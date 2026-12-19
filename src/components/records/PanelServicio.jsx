import { useContext, useEffect, useRef } from "react";
import { EmbebidoContext } from "../../context/EmbebidoContext";
import { useCloseOverlay } from "../../hooks/useCloseOverlay";
import { SlideOverPanel } from "../ui/SlideOverPanel";

// Un servicio a pantalla completa en dos columnas: a la izquierda el texto de origen y el recorrido, a la derecha el formulario.
const DosColumnas = ({ closeTo, izquierda, hayCambios, children }) => {
  const close = useCloseOverlay(closeTo);
  const desdeFondo = useRef(false);
  const esFondo = (e) => e.target.dataset.fondo !== undefined;

  // Tocar el fondo vacio (fuera de las tarjetas y del formulario) sale del servicio, como "Volver". Solo en pantalla ancha: en el celular
  // se tocaria un margen sin querer al desplazar. Si hay un campo en uso, ese primer toque solo cierra su lista o calendario.
  const alPresionar = (e) => {
    const escribiendo = document.activeElement?.matches("input:not([type=checkbox]):not([type=radio]), textarea, select");
    // Se mira donde empezo el toque: seleccionar texto de un campo y soltar fuera no es salir.
    desdeFondo.current = e.button === 0 && esFondo(e) && !escribiendo && window.matchMedia("(min-width: 1024px)").matches;
  };
  const alTocar = (e) => {
    if (!desdeFondo.current || !esFondo(e)) return;
    if (hayCambios?.() && !window.confirm("Hay cambios sin guardar. ¿Salir sin guardarlos?")) return;
    close();
  };

  useEffect(() => {
    const onKeyDown = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [close]);

  return (
    // La barra lateral queda siempre por encima: se le deja su sitio (fijada ocupa mas).
    <div data-slideover-scroll data-fondo onPointerDown={alPresionar} onClick={alTocar} className={`fixed inset-0 z-30 overflow-y-auto bg-background ${localStorage.getItem("gt_sidebar_pinned") === "1" ? "sm:pl-60" : "sm:pl-16"}`}>
      <div data-fondo className="mx-auto grid max-w-[1700px] grid-cols-1 gap-5 px-4 pb-28 pt-[calc(1.5rem+var(--sat))] lg:grid-cols-[minmax(320px,2fr)_minmax(0,3fr)] lg:items-start lg:px-8 lg:pb-10 lg:pt-24">
        <aside className="order-2 flex min-w-0 flex-col gap-4 lg:sticky lg:top-24 lg:order-none">{izquierda}</aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
};

// Sin columna izquierda es el panel lateral de siempre. Dentro del panel dividido de Registros (EmbebidoContext) no es un overlay:
// se muestra en una sola columna, el formulario arriba y las tarjetas del texto de origen y el recorrido debajo.
export const PanelServicio = ({ closeTo, izquierda, hayCambios, children }) => {
  const embebido = useContext(EmbebidoContext);
  if (embebido) {
    return (
      <div className="flex flex-col gap-5">
        {children}
        {izquierda && <div className="flex min-w-0 flex-col gap-4">{izquierda}</div>}
      </div>
    );
  }
  return izquierda ? (
    <DosColumnas closeTo={closeTo} izquierda={izquierda} hayCambios={hayCambios}>
      {children}
    </DosColumnas>
  ) : (
    <SlideOverPanel closeTo={closeTo}>{children}</SlideOverPanel>
  );
};
