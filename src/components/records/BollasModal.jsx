import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { parseApiError } from "../../lib/api";
import { listRecordFilesRequest } from "../../lib/records.api";
import { Alert } from "../ui/Alert";
import { CloseIcon, FileTextIcon } from "../ui/icons";

const GRUPOS = [
  { tipo: "BOLLA", titulo: "Retiro" },
  { tipo: "FOTO_ENTREGA", titulo: "Entrega" },
];
const MARGEN = 8;
const MINIATURA = "flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-lg border border-line/20 bg-line/10 transition hover:ring-2 hover:ring-accent-400 focus-visible:ring-2 focus-visible:ring-accent-400";
const esPdf = (url) => url?.split("?")[0].toLowerCase().endsWith(".pdf");

// Las fotos de las bollas de un servicio en un panel pequeño que flota junto a la flecha, sin tapar ni mover la lista. Al tocar una
// miniatura se ve en grande con el fondo oscurecido; el panel se cierra con la X, con Escape o tocando fuera.
export const BollasModal = ({ record, ancla, onClose }) => {
  const panel = useRef(null);
  const visor = useRef(null);
  const [files, setFiles] = useState(null);
  const [error, setError] = useState("");
  const [grande, setGrande] = useState(null);
  const [posicion, setPosicion] = useState(null);

  useEffect(() => {
    let activo = true;
    listRecordFilesRequest(record.id)
      .then((items) => activo && setFiles(items))
      .catch((err) => activo && setError(parseApiError(err).message));
    return () => {
      activo = false;
    };
  }, [record.id]);

  // Debajo de la flecha y alineado a su derecha; encima si debajo no cabe. Sigue el desplazamiento de la pagina y de la tabla.
  useLayoutEffect(() => {
    const colocar = () => {
      const flecha = ancla.current.getBoundingClientRect();
      const { offsetWidth: ancho, offsetHeight: alto } = panel.current;
      const debajo = flecha.bottom + MARGEN;
      const top = debajo + alto <= window.innerHeight - MARGEN ? debajo : Math.max(MARGEN, flecha.top - MARGEN - alto);
      const left = Math.max(MARGEN, Math.min(flecha.right - ancho, window.innerWidth - ancho - MARGEN));
      setPosicion({ top, left });
    };
    colocar();
    // El panel crece cuando llegan las fotos.
    const observer = new ResizeObserver(colocar);
    observer.observe(panel.current);
    window.addEventListener("scroll", colocar, true);
    window.addEventListener("resize", colocar);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", colocar, true);
      window.removeEventListener("resize", colocar);
    };
  }, [ancla]);

  useEffect(() => {
    const fuera = (e) => {
      // La foto grande esta encima del panel: sus toques son suyos.
      if (panel.current.contains(e.target) || ancla.current.contains(e.target) || visor.current?.contains(e.target)) return;
      onClose();
    };
    // Escape cierra primero la foto grande y despues el panel.
    const tecla = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (grande) setGrande(null);
      else onClose();
    };
    document.addEventListener("pointerdown", fuera);
    window.addEventListener("keydown", tecla, true);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      window.removeEventListener("keydown", tecla, true);
    };
  }, [ancla, grande, onClose]);

  return createPortal(
    <>
      <div
        ref={panel}
        role="dialog"
        aria-label="Bollas del servicio"
        style={posicion ?? { top: 0, left: 0, visibility: "hidden" }}
        className="fixed z-[80] max-h-[min(24rem,calc(100dvh-1rem))] w-64 max-w-[calc(100vw-1rem)] overflow-auto rounded-xl border border-line/20 bg-popover p-3 text-left text-popover-foreground shadow-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13px] font-semibold">Bollas del servicio</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-md p-1 transition hover:bg-line/10">
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>
        <Alert>{error}</Alert>
        {!files && !error && <p role="status" className="py-2 text-[12px] opacity-70">Cargando fotos…</p>}
        {files &&
          GRUPOS.map((grupo) => {
            const fotos = files.filter((f) => f.tipoArchivo === grupo.tipo);
            return (
              <section key={grupo.tipo} className="mt-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide opacity-70">{grupo.titulo}</h3>
                {fotos.length === 0 ? (
                  <p className="mt-1 text-[12px] opacity-60">Sin fotos</p>
                ) : (
                  <ul className="mt-1 flex flex-wrap gap-2">
                    {fotos.map((f, i) => (
                      <li key={f.id}>
                        {esPdf(f.archivoUrl) ? (
                          <a href={f.archivoUrl} target="_blank" rel="noreferrer" aria-label={`${grupo.titulo} ${i + 1} (PDF)`} className={`${MINIATURA} flex-col gap-1 text-[11px] font-semibold`}>
                            <FileTextIcon className="h-6 w-6" />
                            PDF
                          </a>
                        ) : (
                          <button type="button" onClick={() => setGrande(f)} aria-label={`Ampliar ${grupo.titulo.toLowerCase()} ${i + 1}`} className={MINIATURA}>
                            <img src={f.archivoUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
      </div>
      {grande && (
        <div ref={visor} className="fixed inset-0 z-[90] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Foto ampliada">
          <button type="button" aria-label="Cerrar foto" tabIndex={-1} onClick={() => setGrande(null)} className="absolute inset-0 bg-black/85" />
          <img src={grande.archivoUrl} alt="Bolla ampliada" className="relative z-10 max-h-[90dvh] max-w-full rounded-2xl object-contain" />
          <button type="button" onClick={() => setGrande(null)} aria-label="Cerrar" className="absolute right-4 top-[calc(1rem+var(--sat,0px))] z-20 rounded-full bg-black/60 p-2 text-white">
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
      )}
    </>,
    document.body
  );
};
