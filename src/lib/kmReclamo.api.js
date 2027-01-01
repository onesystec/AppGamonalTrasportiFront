import { api } from "./api";

// Km reclamados por servicios anulados o reprogramados: no cuentan hasta que Admin o Responsable los aprueba.
const BASE = "/km-reclamos";

// estado: PENDIENTES (por aprobar y sin declarar) | RESUELTOS. Solo Admin y Responsables.
export const listKmReclamosRequest = (estado = "PENDIENTES") =>
  api.get(BASE, { params: { estado } }).then((res) => res.data.data.items);

// Los del propio chofer: lo que puede declarar y lo que esta en revision.
export const misKmReclamosRequest = () => api.get(`${BASE}/mios`).then((res) => res.data.data.items);

// body: { km, esperaHoras, salida, fin, hasta?, lat?, lng?, nota? } - salida/fin "AAAA-MM-DDTHH:mm" en hora de Roma.
export const declararKmRequest = (recordId, body) => api.post(`${BASE}/${recordId}/declarar`, body).then((res) => res.data.data);

// body: { km?, esperaHoras?, salida?, fin?, motivo? } (motivo obligatorio si se corrige).
export const aprobarKmRequest = (recordId, body) => api.post(`${BASE}/${recordId}/aprobar`, body).then((res) => res.data.data);

export const rechazarKmRequest = (recordId, motivo) => api.post(`${BASE}/${recordId}/rechazar`, { motivo }).then((res) => res.data.data);
