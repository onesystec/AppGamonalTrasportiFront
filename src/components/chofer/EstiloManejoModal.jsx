import clsx from "clsx";
import { useEffect, useState } from "react";
import { EventosTipoModal } from "./EventosTipoModal";
import { MultaChoferCard } from "./MultaChoferCard";
import { PosibleMultaModal } from "./PosibleMultaModal";
import { Alert } from "../ui/Alert";
import { SheetModal } from "../ui/SheetModal";
import { Spinner } from "../ui/Spinner";
import { CameraIcon, ChevronRightIcon } from "../ui/icons";
import { parseApiError } from "../../lib/api";
import { formatDateTime } from "../../lib/format";
import { getMyDrivingDetailRequest } from "../../lib/metas.api";

const TIPOS = [
  ["harshBraking", "Frenadas bruscas"],
  ["harshAcceleration", "Aceleraciones bruscas"],
  ["harshCornering", "Giros bruscos"],
  ["speeding", "Excesos de velocidad"],
];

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
  // Sub-modal abierto encima: { tipo: "<tipo de evento>" } o { multa: <posible multa> }.
  const [sub, setSub] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setDetalle(null);
    setError("");
    setSub(null);
    getMyDrivingDetailRequest(month)
      .then((data) => !cancelled && setDetalle(data))
      .catch((err) => !cancelled && setError(parseApiError(err).message));
    return () => {
      cancelled = true;
    };
  }, [open, month]);

  return (
    <SheetModal open={open} title={`Estilo de manejo · ${monthLabel}`} onDismiss={() => (sub ? setSub(null) : onDismiss())} wide>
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
                Pasos por telecámaras de velocidad en rojo (por encima del límite y de la tolerancia). Son <b>posibles</b> multas: no están confirmadas. Toca una para verla en el mapa.
              </p>
              {detalle.posiblesMultas.length === 0 ? (
                <p className="text-[13px] text-ink-300">Sin pasos en rojo este mes.</p>
              ) : (
                <div className="flex flex-col divide-y divide-line/10 rounded-2xl bg-danger-500/[0.06]">
                  {detalle.posiblesMultas.map((f) => (
                    <button
                      key={`${f.ts}-${f.targa}`}
                      type="button"
                      onClick={() => setSub({ multa: f })}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-left text-[13px] transition first:rounded-t-2xl last:rounded-b-2xl hover:bg-danger-500/10"
                    >
                      <span className="min-w-0 text-ink-200">
                        <span className="block">{formatDateTime(f.ts)} · {f.targa}</span>
                        <span className="block truncate text-[11.5px] text-ink-400">{f.camara ?? "Telecámara"} · límite {Math.round(f.limitKmh)} km/h</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="text-right">
                          <span className="block font-semibold text-danger-500">{Math.round(f.speedKmh)} km/h</span>
                          <span className="block text-[11.5px] text-danger-500">+{Math.round(f.overByKmh)}</span>
                        </span>
                        <ChevronRightIcon className="h-4 w-4 text-ink-400" />
                      </span>
                    </button>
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
                    <button
                      key={key}
                      type="button"
                      disabled={count === 0}
                      onClick={() => setSub({ tipo: key })}
                      className="glass-surface-sm flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition enabled:hover:bg-line/10 enabled:active:scale-[0.98] disabled:cursor-default"
                    >
                      <span className="text-[12.5px] font-medium text-ink-100">{label}</span>
                      <span className="flex items-center gap-1">
                        <span className={clsx("text-[22px] font-semibold leading-none", count > 0 ? "text-warning-500" : "text-success-500")}>{count}</span>
                        {count > 0 && <ChevronRightIcon className="h-4 w-4 text-ink-400" />}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[12px] text-ink-400">
                {detalle.servicios > 0
                  ? `Solo lo ocurrido mientras manejabas, en ${detalle.servicios} ${detalle.servicios === 1 ? "servicio" : "servicios"} de este mes.`
                  : "Todavía no hay servicios con datos este mes."}
                {detalle.truncated && " Hubo muchos eventos: se muestran los más recientes."} Toca un tipo para ver su lista.
              </p>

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

      <EventosTipoModal
        open={Boolean(sub?.tipo)}
        titulo={TIPOS.find(([key]) => key === sub?.tipo)?.[1] ?? ""}
        monthLabel={monthLabel}
        eventos={detalle?.eventos?.filter((e) => e.type === sub?.tipo) ?? []}
        total={detalle?.incidentes?.[sub?.tipo] ?? 0}
        onDismiss={() => setSub(null)}
      />
      {sub?.multa && <PosibleMultaModal multa={sub.multa} onDismiss={() => setSub(null)} />}
    </SheetModal>
  );
};
