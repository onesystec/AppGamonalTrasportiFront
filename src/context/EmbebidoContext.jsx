import { createContext } from "react";

// Cuando una pantalla de detalle (ej. un servicio) se muestra dentro del panel lateral de Registros (pantalla dividida) en vez de como
// overlay: trae onClose para cerrar el panel. null = pantalla normal.
export const EmbebidoContext = createContext(null);
