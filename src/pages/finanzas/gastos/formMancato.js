// Formulario MANCATO PAGAMENTO (aviso del peaje). Todo lo propio de este gasto vive aqui.
import { ReceiptIcon } from "../../../components/ui/icons";
import { parseCosto } from "../../../lib/mancato";
import { createMancatoRequest } from "../../../lib/mancato.api";

export const formMancato = {
  tipo: "MANCATO",
  titulo: "Mancato pagamento",
  detalle: "El aviso del peaje",
  icono: ReceiptIcon,
  color: "199 89% 55%",
  historial: "/finanzas/mis-envios?tipo=mancato",
  filas: [
    [{ id: "fecha", label: "Fecha", type: "date" }, { id: "hora", label: "Hora", type: "time" }],
    [{ id: "costo", label: "Costo (EUR)", decimal: true }],
    [{ id: "numero", label: "N.º de mancato pagamento" }],
    [{ id: "sitioWeb", label: "Sitio web para pagos", opcional: true }],
    [{ id: "entrada", label: "Entrada", opcional: true }, { id: "salida", label: "Salida", opcional: true }],
    [{ id: "targa", label: "Targa", targa: true }],
  ],
  enviar: (f, foto) => {
    const campos = { numero: f.numero.trim(), targa: f.targa, fecha: f.fecha, hora: f.hora, costo: String(parseCosto(f.costo)) };
    for (const id of ["sitioWeb", "entrada", "salida"]) if (f[id].trim()) campos[id] = f[id].trim();
    return createMancatoRequest(campos, { foto });
  },
};
