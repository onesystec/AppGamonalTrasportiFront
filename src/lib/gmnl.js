// Vista de solo lectura dentro de GMNL Logistic (apartado "One Driver Express").
// GMNL abre https://<esta app>/gmnl#t=<pase firmado> en un marco. El pase va despues de "#", asi no llega a los registros
// del servidor. Se recuerda en el sessionStorage de ese marco que la pestaña es de GMNL, para que al navegar siga sin el
// menu de la app y con su propia sesion de lectura, aparte de la sesion normal (que vive en localStorage).
// El tema claro/oscuro lo manda GMNL con el mismo aviso que OneSystec (ver lib/embedded.js).

const CLAVE_EN_GMNL = "gt-gmnl";
const CLAVE_TOKEN = "gt-gmnl-token";

const leer = (clave) => {
  try {
    return sessionStorage.getItem(clave);
  } catch {
    return null;
  }
};
const guardar = (clave, valor) => {
  try {
    if (valor == null) sessionStorage.removeItem(clave);
    else sessionStorage.setItem(clave, valor);
  } catch {
    // Sin almacenamiento: vale solo para esta carga.
  }
};

const llegaDeGmnl = typeof window !== "undefined" && window.location.pathname === "/gmnl";
if (llegaDeGmnl) guardar(CLAVE_EN_GMNL, "1");

/** true si esta pestaña es la vista de GMNL (menu arriba, solo lectura). */
export const EN_GMNL = llegaDeGmnl || leer(CLAVE_EN_GMNL) === "1";

/** Pase recibido en esta carga (solo la primera vez; luego la sesion ya esta abierta). */
export const PASE_GMNL = llegaDeGmnl ? (window.location.hash.match(/[#&]t=([A-Za-z0-9_.-]+)/)?.[1] ?? null) : null;

export const leerTokenGmnl = () => leer(CLAVE_TOKEN);
export const guardarTokenGmnl = (token) => guardar(CLAVE_TOKEN, token);

if (EN_GMNL && typeof document !== "undefined") document.documentElement.dataset.gmnl = "1";
