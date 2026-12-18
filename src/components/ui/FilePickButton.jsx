import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { esAppIphone, pickNativeGalleryPhoto } from "../../lib/camera";
import { CloseIcon, ImageIcon, PaperclipIcon } from "./icons";

const ACCEPT_POR_DEFECTO = "image/*,application/pdf";

// Boton "elegir archivo": galeria, archivos del telefono y PDF (lo que llego por correo o WhatsApp). Mismo manejador que
// CameraPickButton, que recibe un evento con `target.files`.
// En la app de iPhone el selector del sistema siempre ofrece tambien "Tomar foto" (ya hay un boton para eso): ahi se pregunta
// "Galeria de fotos" o "Archivos (PDF)" y cada una abre solo lo suyo.
const ElegirEnIphone = ({ onChange, onError, disabled, className, children }) => {
  const [abierto, setAbierto] = useState(false);
  const pdf = useRef(null);

  const galeria = async () => {
    setAbierto(false);
    try {
      const file = await pickNativeGalleryPhoto();
      if (file) onChange({ target: { files: [file], value: "" } });
    } catch {
      onError?.("No se pudo abrir la galería. Revisa que la app tenga permiso para tus fotos en los Ajustes del teléfono.");
    }
  };
  const archivos = () => {
    setAbierto(false);
    pdf.current?.click();
  };
  const opcion = "flex w-full items-center gap-3 rounded-xl px-3 py-3.5 text-left text-[16px] font-medium text-ink-50 hover:bg-line/10";

  return (
    <>
      <button type="button" className={className} onClick={() => setAbierto(true)} disabled={disabled}>
        {children}
      </button>
      <input ref={pdf} type="file" accept="application/pdf" className="hidden" onChange={onChange} />
      {abierto &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="Elegir archivo">
            <button type="button" aria-label="Cerrar" onClick={() => setAbierto(false)} className="absolute inset-0 bg-backdrop backdrop-blur-sm" />
            <div className="relative rounded-t-3xl border-t border-line/20 bg-background px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
              <span className="mx-auto mb-2 block h-1 w-10 rounded-full bg-line/25" />
              <div className="flex items-center justify-between gap-3 px-1 pb-1">
                <p className="text-[16px] font-semibold text-ink-50">Elegir archivo</p>
                <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar" className="rounded-lg p-1 text-ink-300">
                  <CloseIcon className="h-5 w-5" />
                </button>
              </div>
              <button type="button" className={opcion} onClick={galeria}>
                <ImageIcon className="h-5 w-5 shrink-0 text-ink-300" />
                Galería de fotos
              </button>
              <button type="button" className={opcion} onClick={archivos}>
                <PaperclipIcon className="h-5 w-5 shrink-0 text-ink-300" />
                Archivos (PDF)
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export const FilePickButton = ({ onChange, onError, disabled, className, accept = ACCEPT_POR_DEFECTO, children }) => {
  if (esAppIphone()) return <ElegirEnIphone onChange={onChange} onError={onError} disabled={disabled} className={className}>{children}</ElegirEnIphone>;
  return (
    <label className={className}>
      {children}
      <input type="file" accept={accept} className="hidden" onChange={onChange} disabled={disabled} />
    </label>
  );
};
