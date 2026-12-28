import { api } from "./api";

// Pase de paquete entre choferes (ver pasePaquete.service.js en el backend).
const data = (res) => res.data.data;

export const listPasesEntrantesRequest = () => api.get("/pases").then((res) => data(res).items);
export const listChoferesPaseRequest = () => api.get("/pases/choferes").then((res) => data(res).items);
export const lugarDesdeGpsRequest = (coords) => api.post("/pases/lugar", coords).then((res) => data(res).lugar);
export const paseVigenteRequest = (recordId) => api.get(`/pases/servicio/${recordId}`).then(data);
export const crearPaseRequest = (body) => api.post("/pases", body).then(data);
export const estadoPaseRequest = (id) => api.get(`/pases/${id}`).then(data);
export const cancelarPaseRequest = (id) => api.delete(`/pases/${id}`);
// ref: { codigo } (QR o numero) o { id } (me eligieron en la lista).
export const consultarPaseRequest = (ref) => api.post("/pases/consultar", ref).then(data);
export const recibirPaseRequest = (body) => api.post("/pases/recibir", body).then(data);
