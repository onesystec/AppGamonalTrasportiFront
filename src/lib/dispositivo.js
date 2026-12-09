import { Capacitor } from "@capacitor/core";
import { AccessControl, BiometryType, NativeBiometric } from "@capgo/capacitor-native-biometric";

// Acceso con huella / Face ID / PIN del movil (Back: services/dispositivoConfianza.service.js). La biometria la comprueba el propio
// telefono; recien entonces se lee el token del dispositivo, guardado en el almacen seguro del sistema (Keychain en iOS, Keystore en
// Android), y el servidor lo cambia por una sesion normal. Nunca se guarda la contrasena. Solo en la app nativa: en el navegador no
// se ofrece, y una app instalada antes de este cambio (sin el plugin) tampoco lo muestra hasta que se actualice.

const CLAVE_SEGURA = "gt_dispositivo";
// Datos no secretos, para pintar el boton sin tocar el almacen seguro.
const CLAVE_NOMBRE = "gt_huella_nombre";
const CLAVE_NO_OFRECER = "gt_huella_no";
const CLAVE_ID = "gt_huella_id";

const leer = (clave) => {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
};
const escribir = (clave, valor) => {
  try {
    if (valor === null) localStorage.removeItem(clave);
    else localStorage.setItem(clave, valor);
  } catch {
    // Sin almacenamiento: solo se pierde el recordatorio, no el acceso.
  }
};

export const huellaSoportada = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("NativeBiometric");

const NOMBRES_TIPO = {
  [BiometryType.FACE_ID]: "Face ID",
  [BiometryType.TOUCH_ID]: "Touch ID",
  [BiometryType.FINGERPRINT]: "huella",
  [BiometryType.FACE_AUTHENTICATION]: "reconocimiento facial",
  [BiometryType.IRIS_AUTHENTICATION]: "iris",
  [BiometryType.MULTIPLE]: "huella o rostro",
  [BiometryType.DEVICE_CREDENTIAL]: "PIN del dispositivo",
};

/** { disponible, metodo } — disponible tambien si el movil solo tiene PIN/codigo (sin huella ni cara registradas). */
export const estadoHuella = async () => {
  if (!huellaSoportada()) return { disponible: false, metodo: null };
  try {
    const r = await NativeBiometric.isAvailable({ useFallback: true });
    return { disponible: Boolean(r.isAvailable), metodo: NOMBRES_TIPO[r.biometryType] ?? "PIN del dispositivo" };
  } catch {
    return { disponible: false, metodo: null };
  }
};

export const nombreDispositivo = () => {
  const plataforma = Capacitor.getPlatform();
  const ua = navigator.userAgent ?? "";
  if (plataforma === "ios") return /iPad/.test(ua) ? "iPad" : "iPhone";
  if (plataforma === "android") {
    const modelo = ua.match(/Android [^;]*; ([^;)]+?)(?: Build|\))/)?.[1]?.trim();
    return modelo && modelo !== "K" ? `Android (${modelo})` : "Android";
  }
  return "Dispositivo";
};

/** Nombre de quien activo el acceso en este movil (para el boton del login), o null si no hay. */
export const huellaGuardadaPara = () => (huellaSoportada() ? leer(CLAVE_NOMBRE) : null);

/** Id (no secreto) del dispositivo activado en este movil, para marcarlo en la lista del perfil. */
export const huellaIdLocal = () => (huellaSoportada() ? leer(CLAVE_ID) : null);

export const guardarHuella = async ({ id, token }, nombrePersona) => {
  await NativeBiometric.setData({ key: CLAVE_SEGURA, value: JSON.stringify({ id, token }), accessControl: AccessControl.NONE });
  escribir(CLAVE_NOMBRE, nombrePersona || "tu cuenta");
  escribir(CLAVE_ID, id);
  escribir(CLAVE_NO_OFRECER, null);
};

export const borrarHuella = async () => {
  escribir(CLAVE_NOMBRE, null);
  escribir(CLAVE_ID, null);
  if (!huellaSoportada()) return;
  await NativeBiometric.deleteData({ key: CLAVE_SEGURA }).catch(() => {});
};

// Errores del plugin en que la persona cancelo (no es un fallo para mostrar en rojo).
const CANCELADO = new Set(["11", "15", "16", "17"]);
export const esCancelacion = (err) => CANCELADO.has(String(err?.code ?? ""));

/** Pide huella / cara / PIN al sistema. Lanza si se cancela o falla. */
export const confirmarIdentidad = () =>
  NativeBiometric.verifyIdentity({
    reason: "Entrar en ONE DRIVER Express",
    title: "Entrar en ONE DRIVER Express",
    subtitle: "Usa tu huella, tu cara o el PIN del dispositivo",
    negativeButtonText: "Cancelar",
    // iOS: si falla Face ID / Touch ID, ofrece el codigo del iPhone. Android: huella o cara y, si no, PIN / patron del movil.
    useFallback: true,
    allowedBiometryTypes: [BiometryType.MULTIPLE, BiometryType.DEVICE_CREDENTIAL],
  });

/** Pide huella / cara / PIN y devuelve { id, token } del almacen seguro, o null si no hay nada guardado. Lanza si se cancela o falla. */
export const leerHuella = async () => {
  await confirmarIdentidad();
  try {
    const { value } = await NativeBiometric.getData({ key: CLAVE_SEGURA });
    const datos = JSON.parse(value);
    return datos?.id && datos?.token ? datos : null;
  } catch {
    return null;
  }
};

// "Ahora no" despues de entrar con la contrasena: no se vuelve a ofrecer a esa persona en este movil (se puede activar desde el perfil).
export const noOfrecerHuella = (userId) => escribir(CLAVE_NO_OFRECER, userId);
export const ofrecerHuellaA = (userId) => leer(CLAVE_NO_OFRECER) !== userId;
