import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { formatDateTime } from "../../lib/format";
import clsx from "clsx";
import { esDeHoy, porAceptar, vaAtrasado } from "../../lib/pendientes";
import { classifyRecord } from "../../lib/recordAreas";
import { AreaBadge } from "../records/AreaBadge";
import { BotonAceptar, useVehiculoActual } from "../records/AceptacionChoferCard";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { RetiroModal } from "./RetiroModal";
import { AplicativoDhl } from "../records/AplicativoDhl";

const porEta = (a, b) => new Date(a.eta) - new Date(b.eta);

// Cada servicio de la tarjeta; el atrasado va resaltado en rojo.
const Fila = ({ record, children }) => {
  const atrasado = vaAtrasado(record);
  return (
    <li className={clsx("flex flex-col gap-2", atrasado ? "rounded-2xl border border-danger-500/60 bg-danger-500/10 p-3" : "py-1")}>
      {atrasado && <span className="self-start rounded-full bg-danger-500 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">Atrasado</span>}
      {children}
    </li>
  );
};

const Datos = ({ record, location }) => (
  <Link to={`/records/${record.id}`} state={{ backgroundLocation: location }} className="block min-w-0">
    <span className="flex items-center gap-2">
      <AreaBadge areaKey={classifyRecord(record)} size={22} />
      <span className="truncate text-[15px] font-semibold text-ink-50">{record.shipment || record.codigo}</span>
    </span>
    <AplicativoDhl record={record} className="mt-1.5" />
    <span className="mt-1 block truncate text-[13px] text-ink-100">{record.destinazione}</span>
    <span className="block text-[12px] text-ink-400">
      Entrega: {formatDateTime(record.eta)}
      {record.kilometros != null ? ` · ${Math.round(record.kilometros)} km` : ""}
    </span>
  </Link>
);

// Lo que el chofer tiene entre manos: primero los recien asignados (aceptar), despues los aceptados (confirmar el retiro y
// terminar). Un servicio entregado desaparece; uno atrasado pasa a "Sin sustentar" (ver pasaASinSustentar).
export const ServiciosDeHoy = ({ records, actions, onChanged }) => {
  const location = useLocation();
  const [retiro, setRetiro] = useState(null);
  const nuevos = records.filter(porAceptar).sort(porEta);
  const enCurso = records.filter((r) => esDeHoy(r)).sort(porEta);
  const actual = useVehiculoActual(nuevos.length > 0);

  // Al aceptar se abre el retiro, aunque el servicio ya no corresponda a la lista.
  const aceptado = (record) => {
    if (record?.retiroPendiente) setRetiro(record);
    onChanged();
  };

  return (
    <>
      {nuevos.length + enCurso.length > 0 && (
        <section
          className={clsx("glass-surface rounded-3xl border p-4 sm:p-5", [...nuevos, ...enCurso].some((r) => vaAtrasado(r)) ? "border-danger-500/60" : "border-warning-500/40")}
          aria-label="Servicios de hoy"
        >
          <h2 className="flex items-center gap-2 text-[17px] font-semibold text-ink-50">
            {nuevos.length > 0 ? "Servicios nuevos" : "Servicios de hoy"}
            <span className="rounded-full bg-warning-500 px-2 py-0.5 text-[12px] font-bold text-black">{nuevos.length || enCurso.length}</span>
          </h2>
          <ul className="mt-3 flex flex-col gap-4">
            {nuevos.map((r) => (
              <Fila key={r.id} record={r}>
                <Datos record={r} location={location} />
                <BotonAceptar record={r} actual={actual} onChanged={aceptado} />
              </Fila>
            ))}
            {enCurso.map((r) => (
              <Fila key={r.id} record={r}>
                <Datos record={r} location={location} />
                <Alert>{actions.errors[r.id]}</Alert>
                {!r.retiroPendiente ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <Button className="!w-auto px-6" loading={actions.openingId === r.id} onClick={actions.onClose(r.id)}>
                      Terminar servicio
                    </Button>
                    {r.retiroConfirmadoAt && <span className="text-[12px] font-medium text-success-500">Retirado: {formatDateTime(r.retiroConfirmadoAt)}</span>}
                  </div>
                ) : (
                  <Button className="!w-auto self-start px-6" onClick={() => setRetiro(r)}>
                    Confirmar retiro
                  </Button>
                )}
              </Fila>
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
