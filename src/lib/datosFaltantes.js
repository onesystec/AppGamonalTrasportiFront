import { EN_PROCESO_STATUSES } from "./constants";

// Nada es obligatorio al crear un servicio: lo que quedo sin completar se avisa en Registros.
// Codigo que puso la app sola (no se escribio ninguno ni habia Shipment).
const CODIGO_AUTOMATICO = /^(DHL|AB_SERVICE|EXTRA_PIAZZA|EXTRAS_STEFANIA)-\d{10,}/;
const SIN_CLIENTE = "Por completar";
// Los terminados de antes de esta fecha no se avisan: el historico importado trae huecos.
const DESDE = "2026-12-01";

export const datosFaltantes = (record) => {
  const nada = { codigo: null, aplicativo: false, etiquetas: [], destino: false, cliente: false, km: false, eta: false, descripcion: false };
  if (record.estado === "ANNULLATO" || record.estado === "RISCHEDULATO") return nada;
  if (!EN_PROCESO_STATUSES.includes(record.estado) && String(record.fechaServicio).slice(0, 10) < DESDE) return nada;
  const esDhl = record.spedizzione === "DHL" || record.spedizzione === "AB_SERVICE";
  const faltan = {
    codigo: !record.shipment && CODIGO_AUTOMATICO.test(record.codigo ?? "") ? (esDhl ? "Falta shipment" : "Falta código") : null,
    // En DHL el chofer entra a la app de DHL con ese numero.
    aplicativo: record.spedizzione === "DHL" && EN_PROCESO_STATUSES.includes(record.estado) && !record.aplicativo,
    destino: !record.destinazione,
    cliente: !record.client || record.client.nombre === SIN_CLIENTE,
    km: !record.kilometros,
    eta: Boolean(record.etaPendiente),
    descripcion: record.descripcion != null && !record.descripcion.trim(),
  };
  const etiquetas = [
    faltan.codigo,
    faltan.aplicativo && "Falta aplicativo",
    faltan.destino && "Falta destino",
    faltan.cliente && "Falta cliente",
    faltan.km && "Falta km",
    faltan.eta && "Falta ETA",
    faltan.descripcion && "Falta descripción",
  ].filter(Boolean);
  return { ...faltan, etiquetas };
};
