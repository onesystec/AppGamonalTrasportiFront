import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { parseApiError } from "../../lib/api";
import { listRecordFilesRequest } from "../../lib/records.api";
import { Alert } from "../ui/Alert";
import { CloseIcon, FileTextIcon } from "../ui/icons";

const GRUPOS = [
  { tipo: "BOLLA", titulo: "Retiro" },
  { tipo: "FOTO_ENTREGA", titulo: "Entrega" },
];
const MINIATURA = "flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-lg border border-line/20 bg-line/10 transition hover:ring-2 hover:ring-accent-400 focus-visible:ring-2 focus-visible:ring-accent-400";
const esPdf = (url) => url?.split("?")[0].toLowerCase().endsWith(".pdf");

// Las fotos del servicio (bollas de retiro y de entrega) en miniatura dentro de Editar servicio: con un clic se ve la foto en grande.
export const FotosServicio = ({ recordId }) => {
  const [files, setFiles] = useState(null);
  const [error, setError] = useState("");
  const [grande, setGrande] = useState(null);

  useEffect(() => {
    let activo = true;
    listRecordFilesRequest(recordId)
      .then((items) => activo && setFiles(items))
      .catch((err) => activo && setError(parseApiError(err).message));
    return () => {
      activo = false;
    };
  }, [recordId]);

  useEffect(() => {
    if (!grande) return undefined;
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setGrande(null);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [grande]);

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[13px] font-medium text-ink-100">Fotos</p>
      <Alert>{error}</Alert>
      {!files && !error && <p className="text-[12px] text-ink-400">Cargando fotos…</p>}
      {files && (
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {GRUPOS.map((grupo) => {
            const fotos = files.filter((f) => f.tipoArchivo === grupo.tipo);
            return (
              <section key={grupo.tipo}>
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">{grupo.titulo}</h3>
                {fotos.length === 0 ? (
                  <p className="mt-1 text-[12px] text-ink-400">Sin fotos</p>
                ) : (
                  <ul className="mt-1 flex flex-wrap gap-2">
                    {fotos.map((f, i) => (
                      <li key={f.id}>
                        {esPdf(f.archivoUrl) ? (
                          <a href={f.archivoUrl} target="_blank" rel="noreferrer" aria-label={`${grupo.titulo} ${i + 1} (PDF)`} className={`${MINIATURA} flex-col gap-1 text-[11px] font-semibold text-ink-100`}>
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
      )}
      {grande &&
        createPortal(
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Foto ampliada">
            <button type="button" aria-label="Cerrar foto" tabIndex={-1} onClick={() => setGrande(null)} className="absolute inset-0 bg-black/85" />
            <img src={grande.archivoUrl} alt="Foto ampliada" className="relative z-10 max-h-[90dvh] max-w-full rounded-2xl object-contain" />
            <button type="button" onClick={() => setGrande(null)} aria-label="Cerrar" className="absolute right-4 top-4 z-20 rounded-full bg-black/60 p-2 text-white">
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>,
          document.body,
        )}
    </div>
  );
};
