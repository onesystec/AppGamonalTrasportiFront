import { Capacitor } from "@capacitor/core";

// En el APK / app iOS se usa el plugin nativo de camara, que abre SIEMPRE la camara trasera (el WebView de Android ignora
// capture="environment" y suele abrir la frontal). En el navegador, o en un APK anterior sin el plugin, se usa el input de archivo.
export const hasNativeCamera = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("Camera");

// En la app de iPhone el selector de archivos del sistema siempre ofrece "Tomar foto" aunque se pida galeria: ahi la galeria se abre con el plugin.
export const esAppIphone = () => hasNativeCamera() && Capacitor.getPlatform() === "ios";

// La foto llega como data URL (y no como ruta de archivo): con la web cargada desde un servidor remoto, el WebView de iPhone no deja leer la ruta local.
export const dataUrlToFile = (dataUrl, formato) => {
  const [cabecera, base64] = dataUrl.split(",");
  const tipo = /^data:([^;]+)/.exec(cabecera)?.[1] ?? `image/${formato}`;
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);
  const ext = tipo === "image/png" ? "png" : "jpg";
  return new File([bytes], `foto-${Date.now()}.${ext}`, { type: tipo });
};

// Las fotos a tamano completo llenan la memoria y el telefono cierra la app; 2000 px bastan para leer una bolla o un recibo.
const LADO_MAXIMO = 2000;

// Para que era la foto que se esta tomando: si Android cierra la app con la camara abierta, al volver se sabe donde guardarla
// (ver fotoRecuperada.js).
const PENDIENTE_KEY = "gt_foto_pendiente";
export const leerFotoPendiente = () => {
  try { return JSON.parse(localStorage.getItem(PENDIENTE_KEY)); } catch { return null; }
};
export const olvidarFotoPendiente = () => {
  try { localStorage.removeItem(PENDIENTE_KEY); } catch { /* Almacenamiento no disponible. */ }
};
const anotarFotoPendiente = (contexto) => {
  try { if (contexto) localStorage.setItem(PENDIENTE_KEY, JSON.stringify(contexto)); } catch { /* Almacenamiento no disponible. */ }
};

const tomar = async (source, contexto) => {
  const { Camera, CameraResultType, CameraSource, CameraDirection } = await import("@capacitor/camera");
  anotarFotoPendiente(contexto);
  try {
    const photo = await Camera.getPhoto({
      source: source === "galeria" ? CameraSource.Photos : CameraSource.Camera,
      ...(source === "galeria" ? {} : { direction: CameraDirection.Rear }),
      resultType: CameraResultType.DataUrl,
      quality: 80,
      width: LADO_MAXIMO,
      height: LADO_MAXIMO,
      correctOrientation: true,
    });
    return photo.dataUrl ? dataUrlToFile(photo.dataUrl, photo.format) : null;
  } catch (err) {
    if (/cancel/i.test(String(err?.message ?? err))) return null;
    throw err;
  } finally {
    olvidarFotoPendiente();
  }
};

// Abre la camara trasera y devuelve la foto como File, o null si la persona cancela.
export const takeNativePhoto = (contexto) => tomar("camara", contexto);

// Abre la galeria de fotos (sin camara) y devuelve la foto elegida como File, o null si la persona cancela.
export const pickNativeGalleryPhoto = () => tomar("galeria");
