import { api } from "./api";

const BASE = "/finanzas";

// month: "AAAA-MM" (por defecto, el mes en curso de Roma).
export const getFinanzasResumenRequest = (month) =>
  api.get(`${BASE}/resumen`, { params: { month } }).then((res) => res.data.data.resumen);

// Pago a choferes del mes: total, resumen por chofer y (si se pide un chofer, o si quien
// consulta es chofer) el detalle servicio por servicio.
export const getPagosChoferesRequest = (params) =>
  api.get(`${BASE}/pagos`, { params }).then((res) => res.data.data.pagos);

// Lo que se paga al chofer por cada servicio de un rango de meses ({ desde, hasta } como AAAA-MM): el pago real, el mismo de Pago a choferes. Solo la oficina.
export const getPagoServiciosRequest = (params) =>
  api.get(`${BASE}/pago-servicios`, { params }).then((res) => res.data.data.pagoServicios);

// Costos que el Resumen estima: lo que cuesta cada Area C pagada (areaCEur) y el precio del litro de benzina y de diesel (precioBenzinaEur, precioDieselEur). Los ve la oficina y los cambia el Admin.
export const getCostosEstimadosRequest = () => api.get(`${BASE}/costos-estimados`).then((res) => res.data.data.costos);

export const setCostosEstimadosRequest = (costos) => api.put(`${BASE}/costos-estimados`, costos).then((res) => res.data.data.costos);

// Tarifario aproximado de peajes (aprendido de los mancatos ya subidos) y estado del recalculo de los peajes de los servicios. refrescar vuelve a leer el historial.
export const getPeajesTarifarioRequest = ({ refrescar = false } = {}) =>
  api.get(`${BASE}/peajes-tarifario`, { params: refrescar ? { refrescar: 1 } : {} }).then((res) => res.data.data);

// Calcula los peajes de los servicios ya hechos (solo el Admin): corre en el servidor, de a uno; se mira el avance con getRecalculoPeajesRequest.
export const iniciarRecalculoPeajesRequest = () => api.post(`${BASE}/peajes-estimados/recalcular`, {}).then((res) => res.data.data.recalculo);
export const getRecalculoPeajesRequest = () => api.get(`${BASE}/peajes-estimados/estado`).then((res) => res.data.data.recalculo);

// Ranking de km de choferes y vehiculos: los mismos km que se pagan. periodo: "mes" | "semana"; zona: "MILANO" | "ROMA" (opcional);
// areas: claves de las areas a contar (por defecto las 5 principales, sin "Otros"). Solo OWNER/ADMIN.
export const getKmRankingRequest = ({ periodo = "mes", zona, areas } = {}) =>
  api
    .get(`${BASE}/ranking-km`, { params: { periodo, zona, areas: areas?.length ? areas.join(",") : undefined } })
    .then((res) => res.data.data.ranking);

// Velocidad de pago de un chofer (85, 90 o 95 km/h) desde un mes ("AAAA-MM"); se hereda en los meses siguientes. Solo OWNER/ADMIN.
export const setVelocidadPagoRequest = ({ driverId, month, kmh }) =>
  api.put(`${BASE}/velocidad-pago`, { driverId, month, kmh }).then((res) => res.data.data.velocidadPago);

// Pago aparte del basico de un chofer (el trabajo fuera de horario y la reperibilita se muestran y pagan aparte): activarlo o apagarlo. Solo el Admin.
export const setPagoAparteRequest = ({ driverId, activo }) =>
  api.put(`${BASE}/pago-aparte`, { driverId, activo }).then((res) => res.data.data.pagoAparte);

// Planilla de presencias del mes (Excel, una plaza por chofer). formato: "decimal" (6,68) o "hhmm" (6:41). Solo OWNER/ADMIN.
export const downloadPresenciasRequest = ({ month, formato }) =>
  api.get(`${BASE}/presencias`, { params: { month, formato }, responseType: "blob" }).then((res) => res.data);

// Gastos cargados en los servicios del mes (peajes, Area C, hotel...). Solo OWNER/ADMIN.
export const getGastosServiciosRequest = (month) =>
  api.get(`${BASE}/gastos-servicios`, { params: { month } }).then((res) => res.data.data.gastos);

// Tarifas por km (EUR/km): { AUTO_FURGONCINO, H1_L1, H2_L2, CASONATO, DHL_AB }. Las ve la oficina y las cambia el Admin.
export const getTarifasKmRequest = () => api.get(`${BASE}/tarifas-km`).then((res) => res.data.data.tarifas);

export const setTarifasKmRequest = (tarifas) => api.put(`${BASE}/tarifas-km`, tarifas).then((res) => res.data.data.tarifas);

// Calculo por categoria (Junior, Senior, Master) de Pago a choferes: valores cambiados a mano por chofer en el mes, y guardarlos.
export const getCategoriasPagoRequest = ({ month }) =>
  api.get(`${BASE}/categorias-pago`, { params: { month } }).then((res) => res.data.data.categorias);

export const setCategoriaPagoRequest = (body) => api.put(`${BASE}/categoria-pago`, body).then((res) => res.data.data.categoria);
