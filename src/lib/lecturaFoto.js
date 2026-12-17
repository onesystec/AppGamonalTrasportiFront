import { api } from "./api";

// Todo lo que se hace con la foto en el telefono antes de mandarla: achicarla, ver si salio borrosa y leer el texto (gratis, sin IA).

const cargar = (file) => createImageBitmap(file, { imageOrientation: "from-image" });

const lienzo = (imagen, ladoMaximo) => {
  const escala = Math.min(1, ladoMaximo / Math.max(imagen.width, imagen.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(imagen.width * escala);
  canvas.height = Math.round(imagen.height * escala);
  canvas.getContext("2d").drawImage(imagen, 0, 0, canvas.width, canvas.height);
  return canvas;
};

// JPEG de hasta 2000 px: sube rapido y se lee igual de bien.
export const prepararFoto = async (file) => {
  const imagen = await cargar(file);
  const blob = await new Promise((resolve) => lienzo(imagen, 2000).toBlob(resolve, "image/jpeg", 0.85));
  imagen.close?.();
  return blob ? new File([blob], `foto-${Date.now()}.jpg`, { type: "image/jpeg" }) : file;
};

// Una foto nitida tiene bordes marcados: se mide cuanto cambian los grises de un punto a sus vecinos (laplaciano).
const UMBRAL_BORROSA = 60;
export const estaBorrosa = async (file) => {
  const imagen = await cargar(file);
  const canvas = lienzo(imagen, 700);
  imagen.close?.();
  const { width, height } = canvas;
  const { data } = canvas.getContext("2d").getImageData(0, 0, width, height);
  const gris = new Float32Array(width * height);
  for (let i = 0; i < gris.length; i += 1) gris[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  let suma = 0;
  let cuadrados = 0;
  let n = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const v = 4 * gris[i] - gris[i - 1] - gris[i + 1] - gris[i - width] - gris[i + width];
      suma += v;
      cuadrados += v * v;
      n += 1;
    }
  }
  return n > 0 && cuadrados / n - (suma / n) ** 2 < UMBRAL_BORROSA;
};

let lector = null;
// Se puede llamar al abrir la pantalla para que la primera foto no espere la descarga (queda guardado en el telefono).
export const prepararLector = () => {
  if (!lector) {
    lector = import("tesseract.js")
      .then(({ createWorker }) =>
        createWorker("ita", 1, { workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr", workerBlobURL: false })
      )
      .catch((err) => {
        lector = null;
        throw err;
      });
  }
  return lector;
};

// Texto de la foto, o "" si el telefono no puede o tarda demasiado (la lectura sigue en el servidor).
export const leerTexto = async (file, limiteMs = 25000) => {
  const trabajo = (async () => {
    const worker = await prepararLector();
    const { data } = await worker.recognize(file);
    return data.text ?? "";
  })();
  const limite = new Promise((resolve) => setTimeout(() => resolve(""), limiteMs));
  try {
    return await Promise.race([trabajo, limite]);
  } catch {
    return "";
  }
};

export const leerComprobanteRequest = (tipo, foto, textoOcr) => {
  const form = new FormData();
  form.append("tipo", tipo);
  if (textoOcr) form.append("textoOcr", textoOcr.slice(0, 20000));
  form.append("foto", foto);
  return api.post("/lecturas", form, { timeout: 120000 }).then((res) => res.data.data);
};

// El mismo limite que el servidor.
export const MAX_ARCHIVO_BYTES = 15 * 1024 * 1024;
export const esPdf = (file) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);

// Deja el archivo elegido listo para subir: la foto achicada o el PDF tal cual (algunos telefonos lo entregan sin tipo y el servidor lo rechazaria).
export const prepararArchivo = async (original) => (esPdf(original) ? new File([original], original.name, { type: "application/pdf" }) : prepararFoto(original));

// Datos propuestos para el formulario. El PDF no pasa por el lector del telefono.
export const leerArchivo = async (tipo, archivo) => leerComprobanteRequest(tipo, archivo, esPdf(archivo) ? "" : await leerTexto(archivo));

// Lo leido manda. Lo que no se leyo se vacia solo si nadie lo escribio a mano (sigue como estaba por defecto o tras otra lectura).
export const mezclarLectura = (form, leido, automatico) =>
  Object.fromEntries(Object.entries(leido).map(([k, v]) => [k, v || (form[k] === automatico[k] ? "" : form[k])]));

// Lo que la persona dio por bueno: con esto aprende el bot.
export const confirmarLecturaRequest = (id, final) => api.post(`/lecturas/${id}/confirmar`, { final });
