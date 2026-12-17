import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { parseApiError } from "../../lib/api";
import { listRecordFilesRequest } from "../../lib/records.api";
import { Alert } from "../ui/Alert";
import { CloseIcon, FileTextIcon } from "../ui/icons";

const GRUPOS = [
  { tipo: "BOLLA", titulo: "Bollas de retiro" },
  { tipo: "FOTO_ENTREGA", titulo: "Bollas de entrega" },
];
const esPdf = (url) => url?.split("?")[0].toLowerCase().endsWith(".pdf");

const Cerrar = ({ onClick, className = "" }) => (
  <button type="button" onClick={onClick} aria-label="Cerrar" className={`rounded-full p-2 transition hover:bg-line/15 ${className}`}>
    <CloseIcon className="h-5 w-5" />
  </button>
);

// Las fotos de las bollas de un servicio, encima de la lista (que no se mueve). Al tocar una miniatura se ve en grande con el fondo oscurecido;
// se cierra tocando fuera o con la X.
export const BollasModal = ({ record, onClose }) => {
  const [files, setFiles] = useState(null);
  const [error, setError] = useState("");
  const [grande, setGrande] = useState(null);

  useEffect(() => {
    let activo = true;
    listRecordFilesRequest(record.id)
      .then((items) => activo && setFiles(items))
      .catch((err) => activo && setError(parseApiError(err).message));
    return () => {
      activo = false;
    };
  }, [record.id]);

  useEffect(() => {
    // Escape cierra primero la foto grande y despues la ventana.
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (grande) setGrande(null);
      else onClose();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [grande, onClose]);

  return createPortal(
    <>
      <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Bollas del servicio">
        <button type="button" aria-label="Cerrar" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-backdrop backdrop-blur-sm" />
        <div className="glass-surface relative z-10 max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-background p-5 text-ink-100">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-[18px] font-semibold text-ink-50">Bollas</h2>
              <p className="truncate text-[12px] text-ink-300">
                {record.shipment || record.codigo} · {record.destinazione}
              </p>
            </div>
            <Cerrar onClick={onClose} className="text-ink-300" />
          </div>
          <Alert>{error}</Alert>
          {!files && !error && <p role="status" className="py-6 text-center text-[13px] text-ink-300">Cargando fotos…</p>}
          {files &&
            GRUPOS.map((grupo) => {
              const fotos = files.filter((f) => f.tipoArchivo === grupo.tipo);
              return (
                <section key={grupo.tipo} className="mb-4 last:mb-0">
                  <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-ink-400">
                    {grupo.titulo} ({fotos.length})
                  </h3>
                  {fotos.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-line/15 py-5 text-center text-[13px] text-ink-400">Todavía no hay fotos.</p>
                  ) : (
                    <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                      {fotos.map((f, i) => (
                        <li key={f.id}>
                          {esPdf(f.archivoUrl) ? (
                            <a href={f.archivoUrl} target="_blank" rel="noreferrer" className="flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl border border-line/15 text-[12px] hover:bg-line/10">
                              <FileTextIcon className="h-7 w-7" />
                              PDF
                            </a>
                          ) : (
                            <button type="button" onClick={() => setGrande(f)} className="block aspect-square w-full overflow-hidden rounded-2xl border border-line/15 transition hover:brightness-110">
                              <img src={f.archivoUrl} alt={`${grupo.titulo} ${i + 1}`} loading="lazy" className="h-full w-full object-cover" />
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
      </div>
      {grande && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Foto ampliada">
          <button type="button" aria-label="Cerrar foto" tabIndex={-1} onClick={() => setGrande(null)} className="absolute inset-0 bg-black/85" />
          <img src={grande.archivoUrl} alt="Bolla ampliada" className="relative z-10 max-h-[90dvh] max-w-full rounded-2xl object-contain" />
          <Cerrar onClick={() => setGrande(null)} className="absolute right-4 top-[calc(1rem+var(--sat,0px))] z-20 bg-black/60 text-white" />
        </div>
      )}
    </>,
    document.body
  );
};
