import { EN_PROCESO_STATUSES } from "./constants";
import { desdeCorte } from "./fechasCorte";
import { needsHours } from "./horas";

// Servicios del chofer que todavia le piden algo: terminarlos, cargar las horas de manejo, o declarar los peajes
// de ida/vuelta y el carburante. Es lo que se muestra como "pendiente" en su dashboard y en Mis servicios.
const DAY_MS = 24 * 60 * 60 * 1000;
// Las horas de servicios mas viejos que esto no se recuerdan aca (se ven en Mis horas).
export const PENDING_HOURS_DAYS = 14;

export const PENDING_LABELS = {
  terminar: "Terminar servicio",
  horas: "Horas de manejo",
  corregir: "Corregir horas",
  ida: "Peaje de ida",
  vuelta: "Peaje de vuelta",
  combustible: "Carburante",
};
const FALTANTE_KEYS = ["ida", "vuelta", "combustible"];

// Pasada la ETA con este margen el servicio sin entregar se marca en rojo como atrasado, y con el segundo deja de estar en el
// inicio y pasa a "Sin sustentar".
export const MARGEN_ATRASO_MS = 60 * 60 * 1000;
export const MARGEN_SIN_SUSTENTAR_MS = 12 * 60 * 60 * 1000;

const abierto = (record) => EN_PROCESO_STATUSES.includes(record.estado);
export const porAceptar = (record) => abierto(record) && ["PENDIENTE", "VEHICULO_PENDIENTE"].includes(record.aceptacionChofer);
const pasoLaEta = (record, margen, now) => Boolean(record.eta) && now > new Date(record.eta).getTime() + margen;
export const vaAtrasado = (record, now = Date.now()) => abierto(record) && pasoLaEta(record, MARGEN_ATRASO_MS, now);
export const pasaASinSustentar = (record, now = Date.now()) =>
  abierto(record) && !porAceptar(record) && pasoLaEta(record, MARGEN_SIN_SUSTENTAR_MS, now);
// Si el chofer puede pasar este servicio suyo a otro: "SI", "VENCIDO" (terminado hace mas de 3 dias: lo hace la oficina) o null (no aplica).
// Mismas condiciones que en el servidor (pasePaquete.service.js).
export const sePuedePasar = (record, now = Date.now()) => {
  if (record.relevo || record.cierreSolicitado || (record.origen && !record.traspasoHora)) return null;
  if (record.estado === "CONSEGNATO") return now - new Date(record.fechaServicio).getTime() < 3 * DAY_MS ? "SI" : "VENCIDO";
  return abierto(record) && !record.jornada?.estado && !porAceptar(record) && !record.retiroPendiente ? "SI" : null;
};
// Terminados hace poco que todavia se pueden pasar, por si se toco "Terminar servicio" sin haber entregado. El servidor admite hasta 3 dias.
export const terminadosPorPasar = (records, now = Date.now()) =>
  records.filter(
    (r) => r.estado === "CONSEGNATO" && !r.relevo && now - new Date(r.updatedAt).getTime() < DAY_MS && now - new Date(r.fechaServicio).getTime() < 3 * DAY_MS
  );
// En el inicio: lo ya retirado y lo que se retira o entrega dentro de las proximas 24 horas, mientras no vaya atrasado.
export const esDeHoy = (record, now = Date.now()) => {
  if (!abierto(record) || porAceptar(record) || pasaASinSustentar(record, now)) return false;
  if (record.retiroConfirmadoAt) return true;
  // Un servicio creado sin salida ni ETA se muestra desde su dia.
  const horas = [record.retiroPaqueteAt, record.fechaRetiro, record.eta].filter(Boolean);
  const fechas = (horas.length ? horas : [record.fechaServicio]).map((f) => new Date(f).getTime());
  return Math.min(...fechas) <= now + DAY_MS;
};

// [{ key, label }] de lo que falta en un servicio; vacio = al dia.
export const pendingItems = (record, now = Date.now()) => {
  if (!record || record.estado === "ANNULLATO" || record.estado === "RISCHEDULATO") return [];
  // Los servicios de antes del corte no generan pendientes.
  if (!desdeCorte(record.fechaServicio)) return [];
  // Viaje compacto: lo pendiente de todo el viaje lo lleva el servicio principal.
  if (record.compactado && !record.compactado.principal) return [];
  const items = [];

  if (EN_PROCESO_STATUSES.includes(record.estado)) {
    const accion = record.retiroPendiente ? "Confirmar retiro" : record.compactado ? "Terminar viaje" : PENDING_LABELS.terminar;
    items.push({ key: "terminar", label: vaAtrasado(record, now) ? `Entrega atrasada · ${accion.toLowerCase()}` : accion });
  } else if (needsHours(record) && new Date(record.fechaServicio).getTime() >= now - PENDING_HOURS_DAYS * DAY_MS) {
    const key = record.jornada?.estado === "DEVUELTAS" ? "corregir" : "horas";
    items.push({ key, label: PENDING_LABELS[key] });
  }

  for (const key of FALTANTE_KEYS) {
    if (record.faltantes?.pendientes && record.faltantes[key]) items.push({ key, label: PENDING_LABELS[key] });
  }
  return items;
};

export const isPending = (record) => pendingItems(record).length > 0;

// Que boton principal lleva un servicio pendiente: terminarlo, cargar las horas (los dos abren el mismo
// formulario) o ir al detalle a declarar peajes/carburante.
export const primaryAction = (items) => {
  if (items.some((i) => i.key === "terminar")) return "terminar";
  if (items.some((i) => i.key === "horas" || i.key === "corregir")) return "horas";
  return items.length > 0 ? "detalle" : null;
};

// En proceso primero (por fecha), despues los terminados con faltas, del mas nuevo al mas viejo.
export const sortPending = (a, b) => {
  const aOpen = EN_PROCESO_STATUSES.includes(a.estado);
  const bOpen = EN_PROCESO_STATUSES.includes(b.estado);
  if (aOpen !== bOpen) return aOpen ? -1 : 1;
  const diff = new Date(a.fechaServicio) - new Date(b.fechaServicio);
  return aOpen ? diff : -diff;
};
