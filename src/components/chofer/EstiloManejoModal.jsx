import clsx from "clsx";
import { useEffect, useState } from "react";
import { MultaChoferCard } from "./MultaChoferCard";
import { Alert } from "../ui/Alert";
import { SheetModal } from "../ui/SheetModal";
import { Spinner } from "../ui/Spinner";
import { CameraIcon } from "../ui/icons";
import { parseApiError } from "../../lib/api";
import { formatDateTime } from "../../lib/format";
import { getMyDrivingDetailRequest } from "../../lib/metas.api";

const TIPOS = [
  ["harshBraking", "Frenadas bruscas"],
  ["harshAcceleration", "Aceleraciones bruscas"],
  ["harshCornering", "Giros bruscos"],
  ["speeding", "Excesos de velocidad"],
];
const TIPO_LABEL = Object.fromEntries(TIPOS);

// Detalle de un evento: velocidades implicadas segun el tipo.
const eventoDetalle = (e) => {
  if (e.type === "speeding") return e.speedLimitKmh ? `${Math.round(e.speedKmh)} km/h en un límite de ${Math.round(e.speedLimitKmh)}` : `${Math.round(e.speedKmh)} km/h`;
  if (e.type === "harshCornering") return e.turnAngleDeg ? `giro de ${Math.round(e.turnAngleDeg)}° a ${Math.round(e.speedKmh)} km/h` : `${Math.round(e.speedKmh)} km/h`;
  return e.fromSpeedKmh != null ? `de ${Math.round(e.fromSpeedKmh)} a ${Math.round(e.speedKmh)} km/h` : `${Math.round(e.speedKmh)} km/h`;
};

const Seccion = ({ titulo, children, className }) => (
  <section className={clsx("flex flex-col gap-3", className)}>
    <h3 className="text-[16px] font-semibold text-ink-50">{titulo}</h3>
    {children}
  </section>
);

// Modal de "Estilo de manejo" del chofer: sus eventos del mes (frenadas, aceleraciones y giros bruscos, excesos de velocidad)
// y las multas que la oficina le envio. Los eventos y las telecamaras salen de la segunda API de OneTrack.
// `multas` = las enviadas por la oficina; al cambiar una (subir comprobante) se llama onMultasChanged.
export const EstiloManejoModal = ({ open, month, monthLabel, multas, onMultasChanged, onDismiss }) => {
  const [detalle, setDetalle] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setDetalle(null);
    setError("");
    getMyDrivingDetailRequest(month)
      .then((data) => !cancelled && setDetalle(data))
      .catch((err) => !cancelled && setError(parseApiError(err).message));
    return () => {
      cancelled = true;
    };
  }, [open, month]);

  return (
    <SheetModal open={open} title={`Estilo de manejo · ${monthLabel}`} onDismiss={onDismiss} wide>
      <div className="flex flex-col gap-6">
        {multas.length > 0 && (
          <Seccion titulo="Multas">
            <p className="flex items-start gap-2 rounded-xl bg-danger-500/10 px-3.5 py-2.5 text-[13px] text-danger-500">
              <CameraIcon className="mt-0.5 h-4 w-4 shrink-0" />
              La oficina te envió {multas.length === 1 ? "una multa" : `${multas.length} multas`}. Revisa el PDF y los plazos.
            </p>
            <div className="flex flex-col gap-3">
              {multas.map((multa) => (
                <MultaChoferCard key={multa.id} multa={multa} onChanged={onMultasChanged} />
              ))}
            </div>
          </Seccion>
        )}

        <Alert>{error}</Alert>
        {!detalle && !error && (
          <div className="flex justify-center py-4">
            <Spinner className="h-6 w-6" />
          </div>
        )}

        {detalle?.disponible && (
          <>
            <Seccion titulo="Posibles multas">
              <p className="text-[12.5px] text-ink-300">
                Pasos por telecámaras de velocidad en rojo (por encima del límite y de la tolerancia). Son <b>posibles</b> multas: no están confirmadas.
              </p>
              {detalle.posiblesMultas.length === 0 ? (
                <p className="text-[13px] text-ink-300">Sin pasos en rojo este mes.</p>
              ) : (
                <div className="flex flex-col divide-y divide-line/10 rounded-2xl bg-danger-500/[0.06]">
                  {detalle.posiblesMultas.map((f) => (
                    <div key={`${f.ts}-${f.targa}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]">
                      <span className="min-w-0 text-ink-200">
                        <span className="block">{formatDateTime(f.ts)} · {f.targa}</span>
                        <span className="block truncate text-[11.5px] text-ink-400">{f.camara ?? "Telecámara"} · límite {Math.round(f.limitKmh)} km/h</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-semibold text-danger-500">{Math.round(f.speedKmh)} km/h</span>
                        <span className="block text-[11.5px] text-danger-500">+{Math.round(f.overByKmh)}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {detalle.pasosDentroTolerancia > 0 && (
                <p className="text-[11.5px] text-ink-400">
                  Otros {detalle.pasosDentroTolerancia} {detalle.pasosDentroTolerancia === 1 ? "paso" : "pasos"} superaron el límite por poco, dentro de la tolerancia (5 km/h), y no se cuentan.
                </p>
              )}
            </Seccion>

            <Seccion titulo="Eventos">
              <div className="grid grid-cols-2 gap-2.5">
                {TIPOS.map(([key, label]) => {
                  const count = detalle.incidentes?.[key] ?? 0;
                  return (
                    <div key={key} className="glass-surface-sm flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
                      <span className="text-[12.5px] font-medium text-ink-100">{label}</span>
                      <span className={clsx("text-[22px] font-semibold leading-none", count > 0 ? "text-warning-500" : "text-success-500")}>{count}</span>
                    </div>
                  );
                })}
              </div>
              <p className="text-[12px] text-ink-400">
                {detalle.servicios > 0
                  ? `Solo lo ocurrido mientras manejabas, en ${detalle.servicios} ${detalle.servicios === 1 ? "servicio" : "servicios"} de este mes.`
                  : "Todavía no hay servicios con datos este mes."}
                {detalle.truncated && " Hubo muchos eventos: se muestran los más recientes."}
              </p>

              {detalle.eventos.length > 0 && (
                <div className="flex flex-col divide-y divide-line/10 rounded-2xl bg-line/[0.04]">
                  {detalle.eventos.map((e) => (
                    <div key={`${e.type}-${e.ts}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]">
                      <span className="min-w-0 text-ink-200">
                        <span className="block font-medium">{TIPO_LABEL[e.type]}</span>
                        <span className="block text-[11.5px] text-ink-400">
                          {formatDateTime(e.ts)} · {e.targa}
                        </span>
                      </span>
                      <span className="shrink-0 text-right text-[12px] text-ink-300">{eventoDetalle(e)}</span>
                    </div>
                  ))}
                </div>
              )}
              {detalle.incidentes.speeding > detalle.speedingListados && (
                <p className="text-[11.5px] text-ink-400">De {detalle.incidentes.speeding} excesos de velocidad se listan los {detalle.speedingListados} más graves.</p>
              )}
            </Seccion>
          </>
        )}

        {detalle && !detalle.disponible && (
          <p className="text-[13px] text-ink-300">Los eventos de conducción y las telecámaras todavía no están disponibles.</p>
        )}

        {multas.length === 0 && (
          <Seccion titulo="Multas">
            <p className="text-[13px] text-ink-300">No tienes multas enviadas por la oficina.</p>
          </Seccion>
        )}
      </div>
    </SheetModal>
  );
};
