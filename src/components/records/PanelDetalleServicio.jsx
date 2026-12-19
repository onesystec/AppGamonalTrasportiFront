import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { PageLoader } from "../ui/PageLoader";
import { EmbebidoContext } from "../../context/EmbebidoContext";

const RecordDetailPage = lazy(() => import("../../pages/records/RecordDetailPage").then((m) => ({ default: m.RecordDetailPage })));

// La lista de consegnas queda con mas espacio que el servicio (que ocupa ~1/3 de la pantalla).
export const ANCHO_PANEL_DETALLE = "min(33vw,500px)";

// Pantalla dividida de Registros: la lista a la izquierda y, a la derecha, el servicio elegido completo (el mismo de "Ver mas":
// texto de origen, recorrido, formulario, detalle y archivos), encima de la pagina y sin salir de la lista.
export const PanelDetalleServicio = ({ id, onClose }) => {
  const valor = useMemo(() => ({ onClose }), [onClose]);
  useEffect(() => {
    const onKeyDown = (e) => e.key === "Escape" && !e.defaultPrevented && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  // Arranca a la altura de la tarjeta "Registros de Servicios" (y la sigue al desplazar la pagina, sin subir mas de la barra superior).
  const [arriba, setArriba] = useState(96);
  useEffect(() => {
    const medir = () => {
      const tarjeta = document.querySelector("[data-lista-registros]");
      if (tarjeta) setArriba(Math.max(96, Math.round(tarjeta.getBoundingClientRect().top)));
    };
    medir();
    window.addEventListener("scroll", medir, true);
    window.addEventListener("resize", medir);
    return () => {
      window.removeEventListener("scroll", medir, true);
      window.removeEventListener("resize", medir);
    };
  }, []);

  return createPortal(
    <aside
      aria-label="Servicio"
      data-slideover-scroll
      style={{ width: ANCHO_PANEL_DETALLE, top: arriba }}
      className="glass-surface fixed bottom-4 right-4 z-30 min-w-[380px] overflow-y-auto rounded-3xl bg-background p-4 text-[13px] leading-tight shadow-2xl [&_.glass-input]:!px-3 [&_.glass-input]:!py-1.5 [&_.glass-input]:!text-[13px] [&_form]:!mt-3 [&_form]:!gap-2.5 [&_form_.grid]:!gap-2.5 [&_form_label>span]:!mb-0.5 [&_form_label>span]:!text-[12px] [&_h2]:!text-[15px] [&_.glass-surface]:!p-4"
    >
      <EmbebidoContext.Provider value={valor}>
        <Suspense fallback={<PageLoader />}>
          <RecordDetailPage key={id} idFijo={id} />
        </Suspense>
      </EmbebidoContext.Provider>
    </aside>,
    document.body,
  );
};
