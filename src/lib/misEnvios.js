// Lo que envio el chofer, con la misma forma para los tres tipos: { id, fecha, hora, monto, titulo, detalle, original }.
import { listCombustibleRequest } from "./combustible.api";
import { listMancatosRequest } from "./mancato.api";
import { listOtrosGastosRequest } from "./otrosGastos.api";

const unir = (...partes) => partes.filter(Boolean).join(" · ");

// Las listas vienen de a 50.
const todas = async (pedir, params) => {
  const filas = [];
  for (let page = 1; page <= 20; page += 1) {
    const data = await pedir({ ...params, page, pageSize: 50 });
    filas.push(...data.items);
    if (!data.items.length || filas.length >= data.total) break;
  }
  return filas;
};

export const TIPOS_ENVIO = {
  mancato: {
    nombre: "Mancato",
    cargar: async (rango) =>
      (await todas(listMancatosRequest, { ...rango, orden: "recientes" })).map((m) => ({
        id: m.id,
        fecha: m.fecha.slice(0, 10),
        hora: m.horaTransito,
        monto: Number(m.costo),
        titulo: `N.º ${m.numero}`,
        detalle: unir(m.targa, m.entrada && m.salida ? `${m.entrada} → ${m.salida}` : ""),
      })),
  },
  carburante: {
    nombre: "Carburante",
    cargar: async (rango) =>
      (await todas(listCombustibleRequest, rango)).map((r) => ({
        id: r.id,
        fecha: r.fecha.slice(0, 10),
        hora: r.horaCarga,
        monto: Number(r.monto),
        titulo: r.metodo,
        detalle: r.litros != null ? `${r.litros.toLocaleString("es-ES")} L` : r.targa,
      })),
  },
  otros: {
    nombre: "Otros",
    cargar: async ({ from, to }, userId) =>
      // driverId: el Admin en modo chofer solo ve los suyos.
      (await listOtrosGastosRequest({ driverId: userId })).items
        .filter((g) => g.fecha >= from && g.fecha <= to)
        .map((g) => ({
          id: g.id,
          fecha: g.fecha,
          hora: g.hora,
          monto: Number(g.monto),
          titulo: (g.concepto === "OTRO" && g.descripcion) || g.conceptoLabel,
          detalle: g.direccion ?? "",
          rechazado: g.estado === "RECHAZADO",
          original: g,
        })),
  },
};
