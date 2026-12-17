// Boton "elegir archivo": galeria, archivos del telefono y PDF (lo que llego por correo o WhatsApp). Mismo manejador que
// CameraPickButton, que recibe un evento con `target.files`.
export const FilePickButton = ({ onChange, disabled, className, children }) => (
  <label className={className}>
    {children}
    <input type="file" accept="image/*,application/pdf" className="hidden" onChange={onChange} disabled={disabled} />
  </label>
);
