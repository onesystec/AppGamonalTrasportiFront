// Formulario CARBURANTE (ticket de la gasolinera). Todo lo propio de este gasto vive aqui.
import { FuelIcon } from "../../../components/ui/icons";
import { AREA_OPTIONS, readLastUsed, saveLastUsed } from "../../../lib/combustible";
import { createCombustibleRequest } from "../../../lib/combustible.api";
import { parseCosto } from "../../../lib/mancato";

export const formCarburante = {
  tipo: "CARBURANTE",
  titulo: "Carburante",
  detalle: "El ticket de la gasolinera",
  icono: FuelIcon,
  color: "38 92% 55%",
  historial: "/finanzas/combustible",
  // Cada fila se dibuja en una linea. Orden comun a los tres: cuando, cuanto, identificador, donde y vehiculo.
  filas: [
    [{ id: "fecha", label: "Fecha", type: "date" }, { id: "hora", label: "Hora", type: "time" }],
    [{ id: "monto", label: "Monto (EUR)", decimal: true }],
    [{ id: "numero", label: "N.º o identificador", opcional: true }],
    [{ id: "metodo", label: "Fornitore (gasolinera)", lista: "gastos-metodos" }],
    [{ id: "litros", label: "Litros", decimal: true, opcional: true }, { id: "precioLitro", label: "Precio por litro", decimal: true, opcional: true }],
    [{ id: "direccion", label: "Dirección", opcional: true }],
    [{ id: "targa", label: "Asociar a targa", targa: true }],
    // No sale del ticket: la pide el sistema para los costos. Llega con la ultima que uso el chofer.
    [{ id: "area", label: "Área", options: AREA_OPTIONS }],
  ],
  completar: (form) => {
    const ultimo = readLastUsed();
    form.area = ultimo.area;
    if (!form.metodo) form.metodo = ultimo.metodo;
  },
  enviar: (f, foto) => {
    saveLastUsed({ area: f.area, metodo: f.metodo.trim() });
    const campos = { targa: f.targa, monto: String(parseCosto(f.monto)), metodo: f.metodo.trim(), area: f.area, fecha: f.fecha, hora: f.hora };
    if (f.numero.trim()) campos.numero = f.numero.trim();
    if (f.litros) campos.litros = String(parseCosto(f.litros));
    if (f.precioLitro) campos.precioLitro = String(parseCosto(f.precioLitro));
    if (f.direccion.trim()) campos.direccion = f.direccion.trim();
    return createCombustibleRequest(campos, { comprobante: foto });
  },
};
