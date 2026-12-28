import { confirmarLecturaRequest } from "./lecturaFoto";
import { toRomeInput } from "./solicitudes";
import { crearDesdeTextoRequest } from "./solicitudes.api";

// Guarda un borrador leido de un texto como solicitud pendiente (sin chofer ni vehiculo): la oficina completa o corrige el resto despues.
// Devuelve la solicitud creada (con recordId si el servicio ya entro al registro).
export const guardarBorradorPendiente = async (solicitud) => {
  const esExtra = solicitud.servicio === "EXTRA_PIAZZA";
  const creada = await crearDesdeTextoRequest({
    servicio: solicitud.servicio,
    ...(solicitud.zona ? { zona: solicitud.zona } : {}),
    // El servidor exige cliente, ciudad y fecha: si el texto no los trae se rellenan con un valor provisorio, que se corrige despues.
    cliente: solicitud.cliente?.trim() || "Da completare",
    destinazione: solicitud.destinazione?.trim() || "Da completare",
    ...(esExtra ? {} : { calle: solicitud.calle, cap: solicitud.cap, pais: solicitud.pais }),
    fechaHora: toRomeInput(solicitud.etaPendiente || !solicitud.fechaHora ? new Date().toISOString() : solicitud.fechaHora),
    descripcion: solicitud.descripcion,
    shipment: solicitud.shipment,
    orderNumero: solicitud.orderNumero,
    tipoPedido: esExtra ? "" : solicitud.tipoPedido,
    aplicativo: solicitud.servicio.startsWith("DHL_") ? solicitud.aplicativo : "",
    ritiro: esExtra ? solicitud.ritiro : "",
    km: esExtra ? "" : (solicitud.km ?? ""),
  });
  // Dejado pendiente tambien cuenta: se aprende de lo leido (todavia sin servicio).
  if (solicitud.lecturaId) {
    const [dia = null, hora = null] = solicitud.etaPendiente ? [] : toRomeInput(solicitud.fechaHora).split("T");
    confirmarLecturaRequest(solicitud.lecturaId, { codigo: solicitud.codigo, ritiro: solicitud.ritiro, consegna: solicitud.destinazione, dia, hora }).catch(() => {});
  }
  return creada;
};
