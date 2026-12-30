import { hasNativeCamera, takeNativePhoto } from "../../lib/camera";
import { CameraIcon } from "./icons";

export const MENSAJE_CAMARA = "No se pudo abrir la cámara. Revisa que la app tenga permiso de cámara en los Ajustes del teléfono, o elige un archivo.";

// Boton "Tomar foto": abre directo la camara trasera del celular (solo imagenes). Va al lado del boton de elegir archivo de cada
// pantalla (que sigue aceptando galeria y PDF); usa el mismo manejador, que recibe un evento con `target.files`.
// `onError(mensaje)`: si la camara falla (no si la persona cancela), para que la pantalla lo diga en vez de quedarse sin responder.
export const CameraPickButton = ({ onChange, onError, disabled, className, label = "Tomar foto", contexto, children }) => {
  const contenido = children ?? (
    <>
      <CameraIcon className="h-4 w-4" />
      {label}
    </>
  );
  if (hasNativeCamera()) {
    const tomar = async () => {
      try {
        const file = await takeNativePhoto(contexto);
        if (file) onChange({ target: { files: [file], value: "" } });
      } catch {
        // la persona nego el permiso de camara o el sistema fallo: puede usar "Elegir foto o archivo"
        onError?.(MENSAJE_CAMARA);
      }
    };
    return (
      <button type="button" className={className} onClick={tomar} disabled={disabled}>
        {contenido}
      </button>
    );
  }
  return (
    <label className={className}>
      {contenido}
      <input type="file" accept="image/*" capture="environment" className="hidden" onChange={onChange} disabled={disabled} />
    </label>
  );
};
