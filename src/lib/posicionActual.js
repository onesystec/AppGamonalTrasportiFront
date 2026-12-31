// Una sola lectura de la posicion del celular. Nunca falla: sin permiso, sin GPS o si tarda demasiado devuelve null.
export const posicionActual = ({ timeoutMs = 10000 } = {}) =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60000 }
    );
  });
