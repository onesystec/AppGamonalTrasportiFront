// Formulario OTROS (cualquier otra compra del vehiculo). Todo lo propio de este gasto vive aqui.
import { EuroIcon } from "../../../components/ui/icons";
import { parseCosto } from "../../../lib/mancato";
import { createOtroGastoRequest } from "../../../lib/otrosGastos.api";

export const formOtro = {
  tipo: "OTRO",
  titulo: "Otros",
  detalle: "Aceite, lavado, repuestos…",
  icono: EuroIcon,
  color: "142 70% 48%",
  historial: "/finanzas/mis-envios?tipo=otros",
  filas: [
    [{ id: "fecha", label: "Fecha", type: "date" }, { id: "hora", label: "Hora", type: "time" }],
    [{ id: "monto", label: "Monto (EUR)", decimal: true }],
    // En el sistema se guarda como concepto "Otro" con este texto.
    [{ id: "tipo", label: "Tipo" }],
    [{ id: "direccion", label: "Dirección", opcional: true }],
  ],
  enviar: (f, foto) =>
    createOtroGastoRequest(
      { concepto: "OTRO", descripcion: f.tipo.trim(), monto: String(parseCosto(f.monto)), fecha: f.fecha, hora: f.hora, direccion: f.direccion.trim() },
      foto
    ),
};
