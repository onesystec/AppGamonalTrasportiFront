import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { dataUrlToFile, leerFotoPendiente, olvidarFotoPendiente } from "./camera";
import { uploadRecordFileRequest } from "./records.api";

// Android puede cerrar la app mientras la camara esta abierta. Al volver a abrirse, la foto llega en "appRestoredResult": la de una
// bolla se sube enseguida; la que aun hay que confirmar (retiro, devolucion) espera a que se abra su pantalla.
const recuperadas = new Map();
const clave = (recordId, tipo) => `${recordId}:${tipo}`;

export const fotoRecuperada = (recordId, tipo) => recuperadas.get(clave(recordId, tipo)) ?? null;
export const olvidarRecuperada = (recordId, tipo) => recuperadas.delete(clave(recordId, tipo));

export const escucharFotoRecuperada = () => {
  if (Capacitor.getPlatform() !== "android") return;
  CapacitorApp.addListener("appRestoredResult", async ({ pluginId, methodName, success, data }) => {
    if (pluginId !== "Camera" || methodName !== "getPhoto") return;
    const contexto = leerFotoPendiente();
    olvidarFotoPendiente();
    if (!contexto?.recordId || !success || !data?.dataUrl) return;
    const file = dataUrlToFile(data.dataUrl, data.format);
    if (contexto.subir) {
      try {
        await uploadRecordFileRequest(contexto.recordId, file, contexto.tipo);
        return;
      } catch {
        // Sin red: queda en memoria y la pantalla de terminar la reintenta.
      }
    }
    recuperadas.set(clave(contexto.recordId, contexto.tipo), file);
  });
};
