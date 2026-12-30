import { ultimosAplicativosRequest } from "./records.api";

// Milano / Roma (la app de DHL con la que se hace el servicio). La zona manda cuales se ofrecen: Milano 1-18, Roma 1-10.
export const zonaDe = (record) => (record.extrasPiazzaZona === "ROMA" ? "ROMA" : "MILANO");

// El ultimo que uso cada chofer: se pide una vez y se reutiliza un minuto.
let cache = null;
export const cargarUltimos = () => {
  if (cache && Date.now() - cache.at < 60_000) return cache.promise;
  const promise = ultimosAplicativosRequest();
  cache = { at: Date.now(), promise };
  promise.catch(() => {
    cache = null;
  });
  return promise;
};
export const olvidarUltimos = () => {
  cache = null;
};

// Al asignar un chofer, la lista de Milano de ese servicio se abre sola (tambien si la fila se vuelve a montar al refrescar).
export const EVENTO_MILANO = "milano:pedir";
let pendiente = null;
export const pedirMilano = (recordId, chofer) => {
  pendiente = { recordId, chofer, at: Date.now() };
  window.dispatchEvent(new Event(EVENTO_MILANO));
};
export const tomarPedido = (recordId) => {
  if (!pendiente || pendiente.recordId !== recordId || Date.now() - pendiente.at > 10_000) return null;
  const { chofer } = pendiente;
  pendiente = null;
  return chofer;
};
