import { useState } from "react";
import { formatDateTime } from "../../lib/format";
import clsx from "clsx";
import { esDeHoy, porAceptar, vaAtrasado } from "../../lib/pendientes";
import { classifyRecord } from "../../lib/recordAreas";
import { horaSalidaGiro } from "../../lib/giro";
import { AreaBadge } from "../records/AreaBadge";
import { BotonAceptar, useVehiculoActual } from "../records/AceptacionChoferCard";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { RetiroModal } from "./RetiroModal";
import { CierreModal } from "./CierreModal";
import { parseApiError } from "../../lib/api";
import { updateRecordRequest } from "../../lib/records.api";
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

// Solo informativo: el chofer no abre el editor del servicio desde aqui (eso es del supervisor).
const Datos = ({ record }) => (
  <div className="block min-w-0">
    <span className="flex items-center gap-2">
      <AreaBadge areaKey={classifyRecord(record)} size={22} />
      <span className="truncate text-[15px] font-semibold text-ink-50">{record.shipment || record.codigo}</span>
    </span>
    <AplicativoDhl record={record} className="mt-1.5" />
    <span className="mt-1 block truncate text-[13px] text-ink-100">{record.destinazione}</span>
    {horaSalidaGiro(record) && (
      <span className="block text-[13px] font-semibold text-ink-50">
        Retiro {horaSalidaGiro(record)} · {record.salida?.direccion}
      </span>
    )}
    <span className="block text-[12px] text-ink-400">
      Entrega: {formatDateTime(record.eta)}
      {record.kilometros != null ? ` · ${Math.round(record.kilometros)} km` : ""}
    </span>
  </div>
);

// Lo que el chofer tiene entre manos: primero los recien asignados (aceptar), despues los aceptados (confirmar el retiro y
// terminar). Un servicio entregado desaparece; uno atrasado pasa a "Sin sustentar" (ver pasaASinSustentar).
export const ServiciosDeHoy = ({ records, actions, onChanged }) => {
  const [retiro, setRetiro] = useState(null);
  const [cierre, setCierre] = useState(null);
  const [iniciando, setIniciando] = useState(null);
  const [errorInicio, setErrorInicio] = useState("");

  // "Iniciar": el chofer sale con el paquete retirado y el servicio pasa a "En camino".
  const iniciar = async (r) => {
    setIniciando(r.id);
    setErrorInicio("");
    try {
      await updateRecordRequest(r.id, { estado: "IN_CONSEGNA" });
      onChanged();
    } catch (err) {
      setErrorInicio(parseApiError(err).message);
    } finally {
      setIniciando(null);
    }
  };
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
          <div className="flex items-start justify-between gap-3">
            <h2 className="flex items-center gap-2 text-[17px] font-semibold text-ink-50">
              {nuevos.length > 0 ? "Servicios nuevos" : "Servicios de hoy"}
              <span className="rounded-full bg-warning-500 px-2 py-0.5 text-[12px] font-bold text-black">{nuevos.length || enCurso.length}</span>
            </h2>
            {/* El estado del servicio a la vista, a la altura del titulo: dia y hora en dos lineas. */}
            {nuevos.length === 0 && enCurso[0]?.retiroConfirmadoAt && (
              <span className="shrink-0 text-right text-[12px] font-medium leading-tight text-success-500">
                Retirado: {new Date(enCurso[0].retiroConfirmadoAt).toLocaleDateString("es-ES", { timeZone: "Europe/Rome" })}
                <br />
                Hora: {new Date(enCurso[0].retiroConfirmadoAt).toLocaleTimeString("es-ES", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
          </div>
          <ul className="mt-3 flex flex-col gap-4">
            {nuevos.map((r) => (
              <Fila key={r.id} record={r}>
                <Datos record={r} />
                <BotonAceptar record={r} actual={actual} onChanged={aceptado} />
              </Fila>
            ))}
            {enCurso.map((r) => (
              <Fila key={r.id} record={r}>
                <Datos record={r} />
                <Alert>{actions.errors[r.id]}</Alert>
                {!r.retiroPendiente && r.retiroConfirmadoAt && r.estado === "RITIRATO" && (
                  <Button className="!w-auto self-center px-6" loading={iniciando === r.id} onClick={() => void iniciar(r)}>
                    Iniciar
                  </Button>
                )}
                {!r.retiroPendiente && errorInicio && <Alert>{errorInicio}</Alert>}
                {!r.retiroPendiente && (r.cierreSolicitado ? (
                  <p className="rounded-2xl bg-warning-500/10 px-3 py-2 text-[13px] font-medium text-warning-500">
                    {r.cierreSolicitado.tipo === "ANULADO" ? "Anulación" : "Reprogramación"} enviada: esperando la aprobación del supervisor.
                  </p>
                ) : (
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button variant="ghost" className="!w-auto px-4 !py-2 text-[13px]" onClick={() => setCierre({ record: r, tipo: "REPROGRAMADO" })}>
                      Reprogramado
                    </Button>
                    <Button variant="ghost" className="!w-auto px-4 !py-2 text-[13px]" onClick={() => setCierre({ record: r, tipo: "ANULADO" })}>
                      Anulado
                    </Button>
                  </div>
                ))}
                {!r.retiroPendiente && (
                  <Button className="!w-auto self-center px-8" loading={actions.openingId === r.id} onClick={actions.onClose(r.id)}>
                    Terminar servicio
                  </Button>
                )}
                {r.retiroPendiente && (
                  <Button className="!w-auto self-center px-6" onClick={() => setRetiro(r)}>
                    Confirmar retiro
                  </Button>
                )}
              </Fila>
            ))}
          </ul>
        </section>
      )}

      {cierre && (
        <CierreModal
          record={cierre.record}
          tipo={cierre.tipo}
          onDismiss={() => setCierre(null)}
          onDone={() => {
            setCierre(null);
            onChanged();
          }}
        />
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
