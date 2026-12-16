import { useEffect } from "react";
import { useCloseOverlay } from "../../hooks/useCloseOverlay";
import { SlideOverPanel } from "../ui/SlideOverPanel";

// Un servicio a pantalla completa en dos columnas: a la izquierda el texto de origen y el recorrido, a la derecha el formulario.
const DosColumnas = ({ closeTo, izquierda, children }) => {
  const close = useCloseOverlay(closeTo);
  useEffect(() => {
    const onKeyDown = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [close]);

  return (
    // La barra lateral queda siempre por encima: se le deja su sitio (fijada ocupa mas).
    <div data-slideover-scroll className={`fixed inset-0 z-30 overflow-y-auto bg-background ${localStorage.getItem("gt_sidebar_pinned") === "1" ? "sm:pl-60" : "sm:pl-16"}`}>
      <div className="mx-auto grid max-w-[1700px] grid-cols-1 gap-5 px-4 pb-28 pt-[calc(1.5rem+var(--sat))] lg:grid-cols-[minmax(320px,2fr)_minmax(0,3fr)] lg:items-start lg:px-8 lg:pb-10 lg:pt-24">
        <aside className="order-2 flex min-w-0 flex-col gap-4 lg:sticky lg:top-24 lg:order-none">{izquierda}</aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
};

// Sin columna izquierda es el panel lateral de siempre.
export const PanelServicio = ({ closeTo, izquierda, children }) =>
  izquierda ? (
    <DosColumnas closeTo={closeTo} izquierda={izquierda}>
      {children}
    </DosColumnas>
  ) : (
    <SlideOverPanel closeTo={closeTo}>{children}</SlideOverPanel>
  );
