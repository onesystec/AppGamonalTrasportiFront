import { api } from "./api";

// Que vehiculos ve cada usuario cliente y cada app conectada (Owner y Admin/Responsables).
export const listVehiculosPorClienteRequest = () => api.get("/vehiculos-cliente").then((res) => res.data.data);

// tipo: "usuarios" (usuario cliente) o "apps" (app conectada).
export const guardarVehiculosClienteRequest = (tipo, id, vehiculos) => api.put(`/vehiculos-cliente/${tipo}/${id}`, { vehiculos }).then((res) => res.data.data);
