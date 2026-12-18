import { Capacitor } from "@capacitor/core";

// En el APK / app iOS se usa el plugin nativo de camara, que abre SIEMPRE la camara trasera (el WebView de Android ignora
// capture="environment" y suele abrir la frontal). En el navegador, o en un APK anterior sin el plugin, se usa el input de archivo.
export const hasNativeCamera = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("Camera");

// En la app de iPhone el selector de archivos del sistema siempre ofrece "Tomar foto" aunque se pida galeria: ahi la galeria se abre con el plugin.
export const esAppIphone = () => hasNativeCamera() && Capacitor.getPlatform() === "ios";

// La foto llega como data URL (y no como ruta de archivo): con la web cargada desde un servidor remoto, el WebView de iPhone no deja leer la ruta local.
const dataUrlToFile = (dataUrl, formato) => {
  const [cabecera, base64] = dataUrl.split(",");
  const tipo = /^data:([^;]+)/.exec(cabecera)?.[1] ?? `image/${formato}`;
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);
  const ext = tipo === "image/png" ? "png" : "jpg";
  return new File([bytes], `foto-${Date.now()}.${ext}`, { type: tipo });
};

const tomar = async (source) => {
  const { Camera, CameraResultType, CameraSource, CameraDirection } = await import("@capacitor/camera");
  try {
    const photo = await Camera.getPhoto({
      source: source === "galeria" ? CameraSource.Photos : CameraSource.Camera,
      ...(source === "galeria" ? {} : { direction: CameraDirection.Rear }),
      resultType: CameraResultType.DataUrl,
      quality: 85,
      correctOrientation: true,
    });
    return photo.dataUrl ? dataUrlToFile(photo.dataUrl, photo.format) : null;
  } catch (err) {
    if (/cancel/i.test(String(err?.message ?? err))) return null;
    throw err;
  }
};

// Abre la camara trasera y devuelve la foto como File, o null si la persona cancela.
export const takeNativePhoto = () => tomar("camara");

// Abre la galeria de fotos (sin camara) y devuelve la foto elegida como File, o null si la persona cancela.
export const pickNativeGalleryPhoto = () => tomar("galeria");
