import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { formatDateTime } from "../../lib/format";
import { esDeHoy, porAceptar, retiroHecho } from "../../lib/pendientes";
import { classifyRecord } from "../../lib/recordAreas";
import { AreaBadge } from "../records/AreaBadge";
import { BotonAceptar, useVehiculoActual } from "../records/AceptacionChoferCard";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { RetiroModal } from "./RetiroModal";

const porEta = (a, b) => new Date(a.eta) - new Date(b.eta);

const Datos = ({ record, location }) => (
  <Link to={`/records/${record.id}`} state={{ backgroundLocation: location }} className="block min-w-0">
    <span className="flex items-center gap-2">
      <AreaBadge areaKey={classifyRecord(record)} size={22} />
      <span className="truncate text-[15px] font-semibold text-ink-50">{record.shipment || record.codigo}</span>
    </span>
    <span className="mt-1 block truncate text-[13px] text-ink-100">{record.destinazione}</span>
    <span className="block text-[12px] text-ink-400">
      Entrega: {formatDateTime(record.eta)}
      {record.kilometros != null ? ` · ${Math.round(record.kilometros)} km` : ""}
    </span>
  </Link>
);

// Lo que el chofer tiene entre manos: primero los recien asignados (aceptar), despues los aceptados (confirmar el retiro y
// terminar). Un servicio entregado desaparece; uno atrasado pasa a "Sin sustentar" (ver estaAtrasado).
export const ServiciosDeHoy = ({ records, actions, onChanged }) => {
  const location = useLocation();
  const [retiro, setRetiro] = useState(null);
  const nuevos = records.filter(porAceptar).sort(porEta);
  const enCurso = records.filter((r) => esDeHoy(r)).sort(porEta);
  const actual = useVehiculoActual(nuevos.length > 0);

  // Al aceptar se abre el retiro, aunque el servicio ya no corresponda a la lista.
  const aceptado = (record) => {
    if (record && !retiroHecho(record)) setRetiro(record);
    onChanged();
  };

  return (
    <>
      {nuevos.length + enCurso.length > 0 && (
        <section className="glass-surface rounded-3xl border border-warning-500/40 p-4 sm:p-5" aria-label="Servicios de hoy">
          <h2 className="flex items-center gap-2 text-[17px] font-semibold text-ink-50">
            {nuevos.length > 0 ? "Servicios nuevos" : "Servicios de hoy"}
            <span className="rounded-full bg-warning-500 px-2 py-0.5 text-[12px] font-bold text-black">{nuevos.length || enCurso.length}</span>
          </h2>
          <ul className="mt-3 flex flex-col divide-y divide-line/10">
            {nuevos.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                <Datos record={r} location={location} />
                <BotonAceptar record={r} actual={actual} onChanged={aceptado} />
              </li>
            ))}
            {enCurso.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                <Datos record={r} location={location} />
                <Alert>{actions.errors[r.id]}</Alert>
                {retiroHecho(r) ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <Button className="!w-auto px-6" loading={actions.openingId === r.id} onClick={actions.onClose(r.id)}>
                      Terminar servicio
                    </Button>
                    <span className="text-[12px] font-medium text-success-500">
                      {r.retiroConfirmadoAt ? `Retirado: ${formatDateTime(r.retiroConfirmadoAt)}` : "Retirado"}
                    </span>
                  </div>
                ) : (
                  <Button className="!w-auto self-start px-6" onClick={() => setRetiro(r)}>
                    Confirmar retiro
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {retiro && (
        <RetiroModal
          record={retiro}
          onDismiss={() => setRetiro(null)}
          onDone={() => {
            setRetiro(null);
            onChanged();
          }}
        />
      )}
    </>
  );
};
