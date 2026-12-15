import { SheetModal } from "../ui/SheetModal";
import { formatDateTime } from "../../lib/format";

// Detalle de un evento: velocidades implicadas segun el tipo.
const eventoDetalle = (e) => {
  if (e.type === "speeding") return e.speedLimitKmh ? `${Math.round(e.speedKmh)} km/h en un límite de ${Math.round(e.speedLimitKmh)}` : `${Math.round(e.speedKmh)} km/h`;
  if (e.type === "harshCornering") return e.turnAngleDeg ? `giro de ${Math.round(e.turnAngleDeg)}° a ${Math.round(e.speedKmh)} km/h` : `${Math.round(e.speedKmh)} km/h`;
  return e.fromSpeedKmh != null ? `de ${Math.round(e.fromSpeedKmh)} a ${Math.round(e.speedKmh)} km/h` : `${Math.round(e.speedKmh)} km/h`;
};

// Modal con todos los eventos de UN tipo (frenadas bruscas, aceleraciones, giros o excesos de velocidad) del mes.
// `total` = cuantos hubo en el mes (los excesos de velocidad se listan solo los mas graves).
export const EventosTipoModal = ({ open, titulo, monthLabel, eventos, total, onDismiss }) => (
  <SheetModal open={open} title={`${titulo} · ${monthLabel}`} count={total} onDismiss={onDismiss} nested>
    {eventos.length === 0 ? (
      <p className="text-[13px] text-ink-300">Sin eventos de este tipo este mes.</p>
    ) : (
      <div className="flex flex-col gap-3">
        <p className="text-[12px] text-ink-400">Solo lo ocurrido mientras manejabas, del más reciente al más antiguo.</p>
        <div className="flex flex-col divide-y divide-line/10 rounded-2xl bg-line/[0.04]">
          {eventos.map((e) => (
            <div key={`${e.type}-${e.ts}-${e.targa}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]">
              <span className="min-w-0 text-ink-200">
                <span className="block font-medium">{formatDateTime(e.ts)}</span>
                <span className="block text-[11.5px] text-ink-400">{e.targa}</span>
              </span>
              <span className="shrink-0 text-right text-[12px] text-ink-300">{eventoDetalle(e)}</span>
            </div>
          ))}
        </div>
        {total > eventos.length && <p className="text-[11.5px] text-ink-400">De {total} se listan los {eventos.length} más graves.</p>}
      </div>
    )}
  </SheetModal>
);
