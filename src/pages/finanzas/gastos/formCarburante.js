// Formulario CARBURANTE (ticket de la gasolinera). Todo lo propio de este gasto vive aqui.
import { FuelIcon } from "../../../components/ui/icons";
import { readLastUsed, saveLastUsed } from "../../../lib/combustible";
import { createCombustibleRequest } from "../../../lib/combustible.api";
import { parseCosto } from "../../../lib/mancato";

export const formCarburante = {
  tipo: "CARBURANTE",
  titulo: "Carburante",
  detalle: "El ticket de la gasolinera",
  icono: FuelIcon,
  color: "38 92% 55%",
  historial: "/finanzas/mis-envios?tipo=carburante",
  // Cada fila se dibuja en una linea. Orden comun a los tres: cuando, cuanto, identificador, donde y vehiculo.
  filas: [
    [{ id: "fecha", label: "Fecha", type: "date" }, { id: "hora", label: "Hora", type: "time" }],
    [{ id: "monto", label: "Monto (EUR)", decimal: true }],
    [{ id: "numero", label: "N.º o identificador", opcional: true }],
    [{ id: "metodo", label: "Fornitore (gasolinera)", lista: "gastos-metodos" }],
    [{ id: "litros", label: "Litros", decimal: true, opcional: true }, { id: "precioLitro", label: "Precio por litro", decimal: true, opcional: true }],
    [{ id: "direccion", label: "Dirección", opcional: true }],
    // La targa es la del vehiculo que el chofer confirmo al entrar.
    [{ id: "targa", label: "Asociar a targa", targa: true, delChofer: true }],
  ],
  // Lo que calcula el sistema cuando el ticket no lo trae: precio por litro = monto / litros.
  calculados: {
    precioLitro: (f) => {
      const monto = parseCosto(f.monto);
      const litros = parseCosto(f.litros);
      return monto && litros ? (monto / litros).toFixed(3).replace(".", ",") : "";
    },
  },
  completar: (form) => {
    if (!form.metodo) form.metodo = readLastUsed().metodo;
  },
  enviar: (f, foto) => {
    saveLastUsed({ ...readLastUsed(), metodo: f.metodo.trim() });
    const campos = { targa: f.targa, monto: String(parseCosto(f.monto)), metodo: f.metodo.trim(), fecha: f.fecha, hora: f.hora };
    if (f.numero.trim()) campos.numero = f.numero.trim();
    if (f.litros) campos.litros = String(parseCosto(f.litros));
    if (f.precioLitro) campos.precioLitro = String(parseCosto(f.precioLitro));
    if (f.direccion.trim()) campos.direccion = f.direccion.trim();
    return createCombustibleRequest(campos, { comprobante: foto });
  },
};
