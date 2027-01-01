import { api } from "./api";

// params: { days?: number } - sin days, trae todo el historico (comportamiento de
// siempre); con days, acota a los ultimos N dias (ver ?days en record.controller.js).
export const listRecordsRequest = (params) =>
  api.get("/records", { params }).then((res) => res.data.data.records);

// Panel de "Pendientes" de Registros: acotado a los servicios de HOY en el backend,
// no el historico completo (no tiene sentido traer miles de registros para filtrar
// los pocos que estan en curso ahora mismo).
export const listPendingRecordsRequest = () =>
  api.get("/records/pending").then((res) => res.data.data.records);

// Buscador de Registros (codigo/cliente/chofer/destino) - filtra en el backend, no
// trae el historico completo para buscar en el navegador.
export const searchRecordsRequest = (q) =>
  api.get("/records/search", { params: { q } }).then((res) => res.data.data.records);

// Buscador con filtros (ver RecordFilters.jsx): q, driverId, vehicleId, clientId, estado, spedizzione, from, to (AAAA-MM-DD), montoMin, montoMax (€ recibidos).
// Devuelve { records, total }: total puede ser mayor que records.length (el servidor limita la cantidad que manda).
export const searchRecordsFilteredRequest = (params) =>
  api.get("/records/search", { params }).then((res) => res.data.data);

// Export CSV de Registros (ver ExportRecordsModal.jsx) - todos los filtros son
// opcionales, se mandan tal cual (undefined se omite solo, axios no lo serializa).
export const exportRecordsRequest = (filters) =>
  api.get("/records/export", { params: filters }).then((res) => res.data.data.records);

// Export con TODA la informacion de cada servicio: { columnas, filas } ya escritas como texto (ver recordExport.service.js).
export const exportFullRecordsRequest = (filters) =>
  api
    .get("/records/export", { params: { ...filters, formato: "completo" }, timeout: 120000 })
    .then((res) => res.data.data.csv);

// Resumen liviano (id/fechaServicio/estado) de un mes, para armar el acordeon de
// dias sin traer stops/ruta/economico de cada registro.
export const listRecordsSummaryByMonthRequest = (year, month) =>
  api.get(`/records/${year}/${month}/summary`).then((res) => res.data.data.records);

// Registros completos de un dia especifico (se piden recien al desplegar ese dia).
// Dias de servicios que cambiaron desde la ultima consulta ({ version, instancia } de la respuesta anterior). dias = null: no se sabe cuales.
// Recorrido real del vehiculo (GPS de OneSystec) comparado con la ruta planificada. recalcular: vuelve a pedirlo al GPS.
export const getRecorridoRequest = (id, { recalcular = false } = {}) =>
  api.get(`/records/${id}/recorrido`, { params: recalcular ? { recalcular: 1 } : undefined, timeout: 60000 }).then((res) => res.data.data);

export const getRecordChangesRequest = ({ version, instancia } = {}) =>
  api.get("/records/cambios", { params: version != null ? { desde: version, instancia } : undefined }).then((res) => res.data.data);

export const listRecordsByDayRequest = (year, month, day) =>
  api.get(`/records/${year}/${month}/${day}`).then((res) => res.data.data.records);

// Registros completos de un mes especifico (ej. ranking de KM de flota del mes en
// Vehiculos) - acotado a ese mes, no el historico completo.
export const listRecordsByMonthRequest = (year, month) =>
  api.get(`/records/${year}/${month}`).then((res) => res.data.data.records);

export const createRecordRequest = (payload) =>
  api.post("/records", payload).then((res) => res.data.data.record);

// Servicios sin chofer o sin vehiculo, de cualquier fecha (panel "Por asignar" del Registro de la oficina).
export const listSinAsignarRequest = () => api.get("/records/sin-asignar").then((res) => res.data.data.records);

export const ultimosAplicativosRequest = () => api.get("/records/ultimos-aplicativos").then((res) => res.data.data.ultimos);

// Cambio hecho fuera del formulario del servicio (chofer o Milano desde la tabla): el panel abierto lo tiene que tomar.
export const EVENTO_SERVICIO_CAMBIADO = "record:cambiado";
export const avisarServicioCambiado = (id) => window.dispatchEvent(new CustomEvent(EVENTO_SERVICIO_CAMBIADO, { detail: id }));

export const getRecordRequest = (id) =>
  api.get(`/records/${id}`).then((res) => res.data.data.record);

export const updateRecordRequest = (id, payload) =>
  api.patch(`/records/${id}`, payload).then((res) => res.data.data.record);

// Solo OWNER/ADMIN (el backend lo restringe igual). El registro se elimina
// definitivamente, con sus paradas y archivos asociados.
export const deleteRecordRequest = (id) => api.delete(`/records/${id}`);

export const listRecordFilesRequest = (id) =>
  api.get(`/records/${id}/files`).then((res) => res.data.data.files);

// A demanda desde el mapa: solo se pide para el servicio abierto/seleccionado, no para
// todos los servicios activos en cada refresco de posiciones.
export const getRecordLiveEtaRequest = (id) =>
  api.get(`/records/${id}/eta-en-vivo`).then((res) => res.data.data.eta);

export const resendBollaRequest = (id, fileId) =>
  api.post(`/records/${id}/files/${fileId}/reinvia-bolla`);

// El chofer confirma el retiro: la foto de la bolla va en la misma peticion.
export const confirmarRetiroRequest = (id, file, posicion) => {
  const formData = new FormData();
  formData.append("archivo", file);
  // Posicion del celular: el servidor solo la usa para la llegada estimada si el GPS del vehiculo no reporta.
  if (posicion) for (const [campo, valor] of Object.entries(posicion)) formData.append(campo, String(valor));
  return api.post(`/records/${id}/retiro`, formData).then((res) => res.data.data.record);
};

// El chofer pide reprogramar o anular (el supervisor lo aprueba): km, horas de espera y, segun el caso, nueva fecha o foto al magazzino.
export const solicitarCierreRequest = (id, { tipo, kmHechos, horasEspera, nuevaEta, nota, file, salida, fin, hasta, lat, lng }) => {
  const formData = new FormData();
  formData.append("tipo", tipo);
  formData.append("kmHechos", String(kmHechos));
  formData.append("horasEspera", String(horasEspera || 0));
  if (nuevaEta) formData.append("nuevaEta", nuevaEta);
  if (nota) formData.append("nota", nota);
  for (const [campo, valor] of Object.entries({ salida, fin, hasta, lat, lng })) if (valor != null && valor !== "") formData.append(campo, String(valor));
  if (file) formData.append("archivo", file);
  return api.post(`/records/${id}/cierre-solicitud`, formData).then((res) => res.data.data.record);
};
export const aprobarCierreRequest = (id) => api.post(`/records/${id}/cierre-solicitud/aprobar`).then((res) => res.data.data.record);
export const rechazarCierreRequest = (id) => api.post(`/records/${id}/cierre-solicitud/rechazar`).then((res) => res.data.data.record);

// Nombre de quien firma la bolla (servicios DHL de una app conectada).
export const getPruebasPendientesRequest = (id) =>
  api.get(`/records/${id}/ricezione`, { timeout: 8000 }).then((res) => res.data.data.pendientes);
export const guardarPruebaRequest = (id, datos) => api.post(`/records/${id}/ricezione`, datos).then((res) => res.data.data);

export const uploadRecordFileRequest = (id, file, tipoArchivo) => {
  const formData = new FormData();
  formData.append("archivo", file);
  formData.append("tipoArchivo", tipoArchivo);
  return api
    .post(`/records/${id}/files`, formData)
    .then((res) => res.data.data.file);
};

// Switches de peajes y carburante de un servicio (rapido: no sincroniza con AppSheet).
export const updateDeclaracionesRequest = (id, data) =>
  api.patch(`/records/${id}/declaraciones`, data).then((res) => res.data.data.record);

// Excepcion de la oficina: al servicio no se le exigen peajes ni combustible (con motivo).
export const setFaltantesExcepcionRequest = (id, { aplicar, nota }) =>
  api.patch(`/records/${id}/excepcion`, { aplicar, nota }).then((res) => res.data.data.record);

// Servicios compactados (varios servicios de un chofer en un solo viaje): solo Admin/Responsable.
export const listCompactablesRequest = () =>
  api.get("/records/compactar/sugerencias").then((res) => res.data.data.servicios);

// recordIds en el orden de las paradas: el primero es el servicio principal.
export const compactarRequest = (recordIds) =>
  api.post("/records/compactar", { recordIds }).then((res) => res.data.data.viaje);

export const reordenarCompactadoRequest = (compactadoId, recordIds) =>
  api.patch(`/records/compactar/${compactadoId}`, { recordIds }).then((res) => res.data.data.viaje);

export const descompactarRequest = (compactadoId) => api.delete(`/records/compactar/${compactadoId}`);

// La oficina corrige el reparto de km reales de un viaje: reparto = [{ id, km }] con todos sus servicios.
export const ajustarKmViajeRequest = (compactadoId, { reparto, nota }) =>
  api.put(`/records/compactar/${compactadoId}/km`, { reparto, ...(nota ? { nota } : {}) }).then((res) => res.data.data.viaje);

// Registros sin sustentar del propio chofer: peajes y carburante de sus servicios hechos que nadie subio ni declaro.
// { registros, servicios }.
// Con `month` (AAAA-MM): { registros, servicios } de ese mes y `otrosMeses` con lo que queda sin sustentar en los demas.
export const getSinSustentarRequest = (month) =>
  api.get("/records/sin-sustentar", { params: { month } }).then((res) => res.data.data);

// Circuito del servicio (o del viaje) para verlo en un mapa: { circuito, puntos: [{ tipo, nombre, lat, lng }], geometria }.
// recalcular (solo el Admin): vuelve a calcular el circuito guardado con el calculo de rutas actual.
export const getCircuitoMapaRequest = (id, { recalcular = false } = {}) =>
  api.get(`/records/${id}/circuito`, { params: recalcular ? { recalcular: 1 } : undefined }).then((res) => res.data.data);

// Reprogramacion (solo Admin/Responsable). "previa" devuelve la hora de salida sugerida para una ETA (o la ETA para una
// salida) y los avisos de choque; "km-gps" los km que hizo el vehiculo desde que salio; "reprogramar" crea el servicio nuevo.
export const getReprogramacionPreviaRequest = (id, params) =>
  api.get(`/records/${id}/reprogramacion/previa`, { params }).then((res) => res.data.data);

export const getReprogramacionKmGpsRequest = (id) =>
  api.get(`/records/${id}/reprogramacion/km-gps`, { timeout: 40000 }).then((res) => res.data.data);

export const reprogramarRecordRequest = (id, payload) =>
  api.post(`/records/${id}/reprogramar`, payload).then((res) => res.data.data);

export const deshacerReprogramacionRequest = (id) =>
  api.post(`/records/${id}/reprogramacion/deshacer`).then((res) => res.data.data.record);

// Anular un servicio (solo Admin/Responsable) anotando los km totales que el chofer hizo antes (0 = sin km): esos km se facturan y se
// pagan. Sirve tambien para corregir los km de un servicio ya anulado.
export const anularRecordRequest = (id, payload) =>
  api.post(`/records/${id}/anular`, payload).then((res) => res.data.data.record);

// Anotar o corregir los km de un servicio ya reprogramado, sin cambiarle el estado (solo Admin/Responsable).
export const anotarKmReprogramadoRequest = (id, payload) =>
  api.post(`/records/${id}/reprogramacion/km`, payload).then((res) => res.data.data.record);

// Fijar los km que se le pagan al chofer en un servicio o viaje compacto (solo Admin/Responsable). km null = volver al calculo normal.
export const fijarKmPagoRequest = (id, payload) =>
  api.put(`/records/${id}/km-pago`, payload).then((res) => res.data.data.record);

export const listVehiculosAsignacionRequest = (id) =>
  api.get(`/records/${id}/asignacion/vehiculos`).then((res) => res.data.data.vehicles);

export const confirmarVehiculoAsignacionRequest = (id, vehicleId) =>
  api.post(`/records/${id}/asignacion/vehiculo`, { vehicleId }).then((res) => res.data.data.record);
