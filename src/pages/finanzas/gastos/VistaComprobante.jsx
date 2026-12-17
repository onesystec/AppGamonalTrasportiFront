import { Capacitor } from "@capacitor/core";
import clsx from "clsx";
import { FileTextIcon } from "../../../components/ui/icons";

// Lo que se va a enviar: la foto o captura, o la ficha del PDF. El APK no puede abrir un PDF que aun no se subio.
export const VistaComprobante = ({ foto, vista, className }) => {
  if (foto?.type !== "application/pdf") return <img src={vista} alt="Foto del comprobante" className={clsx("rounded-2xl object-contain", className)} />;
  return (
    <div className="flex w-full items-center gap-3 rounded-2xl border border-line/15 bg-line/5 p-4 text-left">
      <FileTextIcon className="h-8 w-8 shrink-0 text-accent-400" />
      <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-ink-50">{foto.name}</span>
      {!Capacitor.isNativePlatform() && (
        <a href={vista} target="_blank" rel="noreferrer" className="shrink-0 text-[13px] font-medium text-accent-400">
          Ver PDF
        </a>
      )}
    </div>
  );
};
