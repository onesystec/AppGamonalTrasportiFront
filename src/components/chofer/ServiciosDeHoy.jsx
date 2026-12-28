import { useState } from "react";
import clsx from "clsx";
import { esDeHoy, porAceptar, terminadosPorPasar, vaAtrasado } from "../../lib/pendientes";
import { classifyRecord } from "../../lib/recordAreas";
import { horaSalidaGiro } from "../../lib/giro";
import { AreaBadge } from "../records/AreaBadge";
import { BotonAceptar, useVehiculoActual } from "../records/AceptacionChoferCard";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { RetiroModal } from "./RetiroModal";
import { PasarPaqueteModal } from "./PasarPaqueteModal";
import { useLanguage, useT } from "../../i18n/index.jsx";
import { BanIcon, CalendarClockIcon, CheckCircleIcon, CheckIcon, PackageUpIcon } from "../ui/icons";
import { CierreModal } from "./CierreModal";
import { parseApiError } from "../../lib/api";
import { updateRecordRequest } from "../../lib/records.api";
import { AplicativoDhl } from "../records/AplicativoDhl";

const porEta = (a, b) => new Date(a.eta) - new Date(b.eta);

const ROMA = "Europe/Rome";
const hora = (fecha) => new Date(fecha).toLocaleTimeString("es-ES", { timeZone: ROMA, hour: "2-digit", minute: "2-digit" });
const diaRoma = (fecha) => new Date(fecha).toLocaleDateString("en-CA", { timeZone: ROMA });

// "Hoy", "Mañana" o la fecha corta: lo que el chofer necesita saber de un vistazo.
const diaCorto = (fecha, t, locale) => {
  if (diaRoma(fecha) === diaRoma(Date.now())) return t("hoy.today");
  if (diaRoma(fecha) === diaRoma(Date.now() + 24 * 60 * 60 * 1000)) return t("hoy.tomorrow");
  return new Date(fecha).toLocaleDateString(locale, { timeZone: ROMA, weekday: "short", day: "2-digit", month: "2-digit" });
};

// Cada servicio en su tarjeta; el atrasado va resaltado en rojo.
const Tarjeta = ({ record, children }) => {
  const atrasado = vaAtrasado(record);
  return (
    <li className={clsx("glass-surface flex flex-col gap-4 rounded-3xl border p-4 sm:p-5", atrasado ? "border-danger-500/60 bg-danger-500/10" : "border-line/10")}>
      {atrasado && <span className="self-start rounded-full bg-danger-500 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">Atrasado</span>}
      {children}
    </li>
  );
};

const Dato = ({ titulo, valor, detalle }) => (
  <div className="min-w-0 flex-1 rounded-2xl bg-line/[0.06] px-4 py-3">
    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">{titulo}</p>
    <p className="text-[22px] font-bold leading-tight text-ink-50">{valor}</p>
    {detalle && <p className="text-[12px] text-ink-300">{detalle}</p>}
  </div>
);

// Solo informativo: el chofer no abre el editor del servicio desde aqui (eso es del supervisor).
const Datos = ({ record }) => {
  const { t, locale } = useLanguage();
  const salidaGiro = horaSalidaGiro(record);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <AreaBadge areaKey={classifyRecord(record)} size={36} />
        <span className="min-w-0 flex-1 truncate text-[16px] font-semibold text-ink-50">{record.shipment || record.codigo}</span>
        {record.retiroConfirmadoAt && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-success-500/10 px-2.5 py-1 text-[12px] font-semibold text-success-500">
            <CheckIcon className="h-3.5 w-3.5" />
            {t("hoy.pickedUp", { time: hora(record.retiroConfirmadoAt) })}
          </span>
        )}
      </div>
      <AplicativoDhl record={record} />
      <p className="line-clamp-3 break-words text-[19px] font-semibold leading-snug text-ink-50">{record.destinazione}</p>
      {salidaGiro && (
        <p className="text-[13px] font-semibold text-ink-100">
          Retiro {salidaGiro} · {record.salida?.direccion}
        </p>
      )}
      <div className="flex gap-3">
        <Dato
          titulo={t("hoy.delivery")}
          valor={record.eta ? hora(record.eta) : "—"}
          detalle={record.eta ? diaCorto(record.eta, t, locale) : t("hoy.noTime")}
        />
        {record.kilometros != null && <Dato titulo={t("hoy.distance")} valor={`${Math.round(record.kilometros)} km`} />}
      </div>
    </div>
  );
};

// Acciones del dia: botones grandes con su icono, faciles de tocar con una mano.
const claseAccion =
  "glass-surface-sm flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-center text-[13px] font-semibold text-ink-50 transition hover:bg-line/10 active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-line/20";

// Las excepciones van aparte y discretas, para no tocarlas sin querer.
const Excepcion = ({ icon: Icon, onClick, children }) => (
  <button type="button" onClick={onClick} className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl text-[13px] font-medium text-ink-300 transition hover:bg-line/10 hover:text-ink-50">
    <Icon className="h-4 w-4" />
    {children}
  </button>
);

// Lo que el chofer tiene entre manos: primero los recien asignados (aceptar), despues los aceptados (confirmar el retiro y
// terminar). Un servicio entregado desaparece; uno atrasado pasa a "Sin sustentar" (ver pasaASinSustentar).
export const ServiciosDeHoy = ({ records, actions, onChanged }) => {
  const [retiro, setRetiro] = useState(null);
  const [cierre, setCierre] = useState(null);
  const [pasar, setPasar] = useState(null);
  const t = useT();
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
  const terminados = terminadosPorPasar(records);

  // Al aceptar se abre el retiro, aunque el servicio ya no corresponda a la lista.
  const aceptado = (record) => {
    if (record?.retiroPendiente) setRetiro(record);
    onChanged();
  };

  return (
    <>
      {nuevos.length + enCurso.length > 0 && (
        <section className="flex flex-col gap-3" aria-label="Servicios de hoy">
          <h2 className="flex items-center gap-2 px-1 text-[20px] font-semibold text-ink-50">
            {nuevos.length > 0 ? "Servicios nuevos" : "Servicios de hoy"}
            <span className="rounded-full bg-warning-500 px-2 py-0.5 text-[12px] font-bold text-black">{nuevos.length || enCurso.length}</span>
          </h2>
          <ul className="flex flex-col gap-4">
            {nuevos.map((r) => (
              <Tarjeta key={r.id} record={r}>
                <Datos record={r} />
                <BotonAceptar record={r} actual={actual} onChanged={aceptado} />
              </Tarjeta>
            ))}
            {enCurso.map((r) => {
              const enviado = r.cierreSolicitado;
              const porIniciar = !r.retiroPendiente && r.retiroConfirmadoAt && r.estado === "RITIRATO";
              // Entregado a otro chofer: ya no lleva el paquete, solo le queda terminar su tramo.
              const sePuedePasar = !r.retiroPendiente && !r.relevo && !enviado;
              return (
                <Tarjeta key={r.id} record={r}>
                  <Datos record={r} />
                  <Alert>{actions.errors[r.id]}</Alert>
                  {!r.retiroPendiente && errorInicio && <Alert>{errorInicio}</Alert>}
                  {r.relevo && (
                    <p className="rounded-2xl bg-line/[0.06] px-3 py-2 text-[13px] font-medium text-ink-100">
                      {t("pase.passedTo", { name: `${r.relevo.chofer?.nombre ?? ""} ${r.relevo.chofer?.apellido ?? ""}`.trim() })}
                    </p>
                  )}
                  {!r.retiroPendiente && enviado && (
                    <p className="rounded-2xl bg-warning-500/10 px-3 py-2 text-[13px] font-medium text-warning-500">
                      {enviado.tipo === "ANULADO" ? "Anulación" : "Reprogramación"} enviada: esperando la aprobación del supervisor.
                    </p>
                  )}

                  {/* Una sola accion principal: el siguiente paso del servicio. */}
                  {r.retiroPendiente ? (
                    <Button className="min-h-[56px] !text-[17px]" onClick={() => setRetiro(r)}>
                      Confirmar retiro
                    </Button>
                  ) : porIniciar ? (
                    <Button className="min-h-[56px] !text-[17px]" loading={iniciando === r.id} onClick={() => void iniciar(r)}>
                      Iniciar
                    </Button>
                  ) : (
                    <Button className="min-h-[56px] !text-[17px]" loading={actions.openingId === r.id} onClick={actions.onClose(r.id)}>
                      <CheckCircleIcon className="h-5 w-5" />
                      Terminar servicio
                    </Button>
                  )}

                  {(sePuedePasar || porIniciar) && (
                    <div className="grid auto-cols-fr grid-flow-col gap-3">
                      {sePuedePasar && (
                        <button type="button" className={claseAccion} onClick={() => setPasar(r)}>
                          <PackageUpIcon className="h-6 w-6 text-brand" />
                          {t("pase.pass")}
                        </button>
                      )}
                      {porIniciar && (
                        <button type="button" className={claseAccion} disabled={actions.openingId === r.id} onClick={actions.onClose(r.id)}>
                          <CheckCircleIcon className="h-6 w-6 text-brand" />
                          Terminar servicio
                        </button>
                      )}
                    </div>
                  )}

                  {!r.retiroPendiente && !r.relevo && !enviado && (
                    <div className="border-t border-line/10 pt-2">
                      <p className="text-center text-[12px] text-ink-400">{t("hoy.notDone")}</p>
                      <div className="flex gap-2">
                        <Excepcion icon={CalendarClockIcon} onClick={() => setCierre({ record: r, tipo: "REPROGRAMADO" })}>
                          Reprogramado
                        </Excepcion>
                        <Excepcion icon={BanIcon} onClick={() => setCierre({ record: r, tipo: "ANULADO" })}>
                          Anulado
                        </Excepcion>
                      </div>
                    </div>
                  )}
                </Tarjeta>
              );
            })}
          </ul>
        </section>
      )}

      {terminados.length > 0 && (
        <section className="glass-surface flex flex-col rounded-3xl p-4" aria-label={t("pase.finishedTitle")}>
          <h2 className="text-[15px] font-semibold text-ink-50">{t("pase.finishedTitle")}</h2>
          <p className="text-[12px] text-ink-400">{t("pase.finishedHint")}</p>
          <ul className="mt-1 flex flex-col divide-y divide-line/10">
            {terminados.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5">
                <AreaBadge areaKey={classifyRecord(r)} size={28} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-ink-50">{r.shipment || r.codigo}</p>
                  <p className="truncate text-[12px] text-ink-300">{r.destinazione}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPasar(r)}
                  className="glass-surface-sm flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold text-ink-50 transition hover:bg-line/10"
                >
                  <PackageUpIcon className="h-4 w-4 text-brand" />
                  {t("pase.pass")}
                </button>
              </li>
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

      {pasar && (
        <PasarPaqueteModal
          record={pasar}
          onDismiss={() => setPasar(null)}
          onDone={() => {
            setPasar(null);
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
