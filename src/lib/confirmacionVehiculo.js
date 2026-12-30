// En localStorage y por sesion: si el telefono cierra la app (pasa al abrir la camara) al volver no se pregunta otra vez la
// matricula. Con un inicio de sesion nuevo se vuelve a preguntar.
const STORAGE_KEY = "gt_confirmacion_vehiculo";
let confirmedSession = null;

export const clearConfirmacionVehiculo = () => {
  confirmedSession = null;
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* Almacenamiento no disponible. */ }
};

export const wasConfirmed = (session) => {
  if (confirmedSession === session) return true;
  try { return localStorage.getItem(STORAGE_KEY) === session; } catch { return false; }
};

export const markConfirmed = (session) => {
  confirmedSession = session;
  try { localStorage.setItem(STORAGE_KEY, session); } catch { /* Se conserva en memoria. */ }
};
