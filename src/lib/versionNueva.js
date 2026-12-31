// Al publicar una version nueva, los archivos de la anterior dejan de existir: un telefono que la tenia abierta falla al cargar la
// siguiente pantalla. Se recarga la app (como mucho una vez cada 30 s, para no entrar en bucle si el fallo es otro).
const CLAVE = "gt_recarga_version";
const ESPERA_MS = 30 * 1000;

// Chrome / Android, Firefox y Safari / iPhone lo dicen con palabras distintas.
export const esFalloDeCarga = (error) =>
  /dynamically imported module|importing a module script failed|not a valid javascript mime type|unable to preload/i.test(String(error?.message ?? error));

export const recargarUnaVez = () => {
  try {
    if (Date.now() - Number(sessionStorage.getItem(CLAVE) || 0) < ESPERA_MS) return;
    sessionStorage.setItem(CLAVE, String(Date.now()));
  } catch {
    return; // Sin almacenamiento no se puede evitar un bucle: queda el boton de recargar.
  }
  window.location.reload();
};

export const escucharVersionNueva = () => window.addEventListener("vite:preloadError", () => recargarUnaVez());
