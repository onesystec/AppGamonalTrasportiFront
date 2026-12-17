import { Link, useLocation } from "react-router-dom";
import { formatDateTime } from "../../lib/format";
import { classifyRecord } from "../../lib/recordAreas";
import { AreaBadge } from "../records/AreaBadge";
import { BotonAceptar, useVehiculoActual } from "../records/AceptacionChoferCard";

const ABIERTOS = ["IN_SOSPESO", "IN_CONSEGNA", "RITIRATO"];
export const porAceptar = (record) => ABIERTOS.includes(record.estado) && ["PENDIENTE", "VEHICULO_PENDIENTE"].includes(record.aceptacionChofer);

// Los servicios que la oficina le acaba de asignar: hasta que no los acepta no tienen matricula.
export const ServiciosNuevos = ({ records, onChanged }) => {
  const location = useLocation();
  const nuevos = records.filter(porAceptar).sort((a, b) => new Date(a.eta) - new Date(b.eta));
  const actual = useVehiculoActual(nuevos.length > 0);
  if (nuevos.length === 0) return null;

  return (
    <section className="glass-surface rounded-3xl border border-warning-500/40 p-4 sm:p-5" aria-label="Servicios nuevos por aceptar">
      <h2 className="flex items-center gap-2 text-[17px] font-semibold text-ink-50">
        Servicios nuevos
        <span className="rounded-full bg-warning-500 px-2 py-0.5 text-[12px] font-bold text-black">{nuevos.length}</span>
      </h2>
      <p className="mt-0.5 text-[12px] text-ink-300">Acéptalos para registrarlos con tu vehículo.</p>
      <ul className="mt-3 flex flex-col divide-y divide-line/10">
        {nuevos.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
            <Link to={`/records/${r.id}`} state={{ backgroundLocation: location }} className="block min-w-0">
              <span className="flex items-center gap-2">
                <AreaBadge areaKey={classifyRecord(r)} size={22} />
                <span className="truncate text-[15px] font-semibold text-ink-50">{r.shipment || r.codigo}</span>
              </span>
              <span className="mt-1 block truncate text-[13px] text-ink-100">{r.destinazione}</span>
              <span className="block text-[12px] text-ink-400">
                Entrega: {formatDateTime(r.eta)}
                {r.kilometros != null ? ` · ${Math.round(r.kilometros)} km` : ""}
              </span>
            </Link>
            <BotonAceptar record={r} actual={actual} onChanged={onChanged} />
          </li>
        ))}
      </ul>
    </section>
  );
};
