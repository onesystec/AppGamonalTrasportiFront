import { formatDateTime } from "../../lib/format";
import { GlassCard } from "../ui/GlassCard";

const EVENTOS = { RETIRO: "Retiro (aceptó)", ENTREGA: "Entrega", CORRECCION: "Corrección de oficina" };

// Con que matricula se retiro y se entrego el servicio, y quien la corrigio.
export const HistorialMatriculas = ({ historial = [] }) => (
  <GlassCard className="!p-4">
    <h2 className="text-[14px] font-semibold text-ink-50">Historial de matrículas</h2>
    {historial.length === 0 ? (
      <p className="mt-2 text-[12px] text-ink-400">La matrícula se anota cuando el chofer acepta el servicio.</p>
    ) : (
      <ol className="mt-3 flex flex-col gap-3 border-l border-line/15 pl-3">
        {historial.map((h) => (
          <li key={h.id} className="text-[12px]">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="font-semibold text-ink-50">
                {h.targa}
                {h.modelo ? <span className="font-normal text-ink-400"> · {h.modelo}</span> : null}
              </span>
              <span className="text-ink-400">{formatDateTime(h.fecha)}</span>
            </p>
            <p className="text-ink-300">
              {EVENTOS[h.evento] ?? h.evento} · {h.driverNombre}
              {h.autorNombre ? ` · por ${h.autorNombre}` : ""}
            </p>
          </li>
        ))}
      </ol>
    )}
  </GlassCard>
);
