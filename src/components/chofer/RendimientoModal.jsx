import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MancatoKpi } from "../mancato/MancatoKpi";
import { Alert } from "../ui/Alert";
import { SheetModal } from "../ui/SheetModal";
import { Spinner } from "../ui/Spinner";
import { AlertTriangleIcon, ClockIcon, RouteIcon, TruckIcon } from "../ui/icons";
import { parseApiError } from "../../lib/api";
import { getPagosChoferesRequest } from "../../lib/finanzas.api";
import { formatKm } from "../../lib/format";
import { formatHours, pagaPorKm } from "../../lib/horas";

const ProgressBar = ({ pct, color }) => (
  <div className="h-2 overflow-hidden rounded-full bg-line/15">
    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: `hsl(${color})` }} />
  </div>
);

// Modal de "Mi meta / Km del mes": la meta de km, los km del mes y el resumen de lo que antes era la pantalla "Mis horas"
// (horas de manejo y de espera, servicios, asistencia y servicios devueltos). Las horas se piden al abrirlo. Sin dinero.
export const RendimientoModal = ({ open, month, monthLabel, progress, onDismiss }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setData(null);
    setError("");
    getPagosChoferesRequest({ month })
      .then((pagos) => !cancelled && setData(pagos))
      .catch((err) => !cancelled && setError(parseApiError(err).message));
    return () => {
      cancelled = true;
    };
  }, [open, month]);

  const meta = progress?.meta;
  const cumplida = progress?.cumplida;
  const goalColor = cumplida ? "142 70% 45%" : "212 90% 60%";
  const me = data?.porChofer?.[0];
  const servicios = data?.servicios ?? [];
  // Servicios anteriores al pago por km que todavia tienen horas por corregir (los de ahora salen de los km).
  const devueltas = servicios.filter((s) => !s.incluidoEnViaje && !pagaPorKm({ fechaServicio: s.fecha }) && s.horasEstado === "DEVUELTAS").length;

  return (
    <SheetModal open={open} title={`Mi meta y mis horas · ${monthLabel}`} onDismiss={onDismiss} wide>
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="glass-surface-sm flex flex-col gap-2 rounded-2xl p-4">
            <span className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-normal text-ink-300">
              <RouteIcon className="h-4 w-4" style={{ color: `hsl(${goalColor})` }} /> Mi meta
            </span>
            {meta ? (
              <>
                <span className="text-[30px] font-semibold leading-none" style={{ color: `hsl(${goalColor})` }}>
                  {progress.porcentaje}%
                </span>
                <ProgressBar pct={Math.min(100, progress.porcentaje ?? 0)} color={goalColor} />
                <span className="text-[12px] text-ink-300">
                  {cumplida ? "¡Cumplida!" : `de ${formatKm(meta)} · faltan ${formatKm(progress.faltan)}`}
                </span>
              </>
            ) : (
              <>
                <span className="text-[30px] font-semibold leading-none text-ink-400">—</span>
                <span className="text-[12px] text-ink-300">Tu meta todavía no está definida</span>
              </>
            )}
          </div>
          <div className="glass-surface-sm flex flex-col gap-2 rounded-2xl p-4">
            <span className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-normal text-ink-300">
              <TruckIcon className="h-4 w-4 text-accent-400" /> Km del mes
            </span>
            <span className="text-[30px] font-semibold leading-none text-accent-300">
              {Math.round(progress?.km ?? 0).toLocaleString("es-AR")}
            </span>
            <span className="text-[12px] text-ink-300">kilómetros recorridos</span>
          </div>
        </div>

        <h3 className="flex items-center gap-2 text-[16px] font-semibold text-ink-50">
          <ClockIcon className="h-5 w-5 text-accent-400" />
          Mis horas
        </h3>

        <Alert>{error}</Alert>
        {!data && !error && (
          <div className="flex justify-center py-6">
            <Spinner className="h-6 w-6" />
          </div>
        )}

        {data && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <MancatoKpi
                icon={ClockIcon}
                label="Horas de manejo"
                value={formatHours((me?.horas ?? 0) + (me?.horasManejo ?? 0))}
                detail={`${formatKm(me?.km ?? 0)} recorridos${me?.adicionales?.count ? ` - ${formatHours(me.adicionales.horas)} adicionales` : ""}`}
                color="#2f8dff"
              />
              <MancatoKpi
                icon={ClockIcon}
                label="Horas de espera"
                value={formatHours(me?.esperaHoras ?? 0)}
                detail="Declaradas"
                color="#22d3ee"
              />
              <MancatoKpi
                icon={RouteIcon}
                label="Servicios"
                value={data.total.servicios}
                detail="Entregados"
                color="#ff8a1a"
              />
            </div>

            {me?.asistencia && (
              <p className="text-[13px] text-ink-300">
                Asistencia: <b className="text-success-500">{me.asistencia.trabajados}</b> dias trabajados
                {me.asistencia.noTrabajados > 0 && (
                  <>
                    {" "}&middot; <b className="text-danger-500">{me.asistencia.noTrabajados}</b> sin justificar
                  </>
                )}
                {me.asistencia.justificados > 0 && (
                  <>
                    {" "}&middot; <b className="text-warning-500">{me.asistencia.justificados}</b> justificados
                  </>
                )}
                .{" "}
                <Link to="/calendario" className="text-accent-400 hover:text-accent-300">
                  Ver calendario
                </Link>
              </p>
            )}

            {devueltas > 0 && (
              <div className="flex items-start gap-2.5 rounded-xl bg-warning-500/10 px-4 py-3 text-[13px] text-warning-500">
                <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{`${devueltas} ${devueltas === 1 ? "servicio devuelto para corregir" : "servicios devueltos para corregir"}`}.</span>
              </div>
            )}

            <Link to="/mis-horas" className="text-[14px] font-medium text-accent-400 hover:text-accent-300">
              Ver el detalle de cada servicio &rarr;
            </Link>
          </>
        )}
      </div>
    </SheetModal>
  );
};
