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

const CATEGORIAS = [
  ["harshBraking", "Frenadas bruscas"],
  ["harshAcceleration", "Aceleraciones bruscas"],
  ["harshCornering", "Giros bruscos"],
  ["speeding", "Exceso de velocidad"],
];

const Seccion = ({ titulo, children, className }) => (
  <section className={clsx("flex flex-col gap-3", className)}>
    <h3 className="text-[16px] font-semibold text-ink-50">{titulo}</h3>
    {children}
  </section>
);

// Modal de "Estilo de manejo" del chofer: sus eventos del mes (frenadas, aceleraciones y giros bruscos, excesos de velocidad)
// y las multas que la oficina le envio. `estilo` = el puntaje que ya muestra la tarjeta (con el puntaje de cada categoria).
// `multas` = las enviadas por la oficina; al cambiar una (subir comprobante) se llama onMultasChanged.
export const EstiloManejoModal = ({ open, month, monthLabel, estilo, multas, onMultasChanged, onDismiss }) => {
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

  const puntos = estilo?.categorias ?? {};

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

        <Seccion titulo="Eventos">
          <Alert>{error}</Alert>
          {!detalle && !error && (
            <div className="flex justify-center py-4">
              <Spinner className="h-6 w-6" />
            </div>
          )}

          {detalle && (
            <>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {CATEGORIAS.map(([key, label]) => {
                  const count = detalle.incidentes?.[key];
                  return (
                    <div key={key} className="glass-surface-sm flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
                      <span className="min-w-0">
                        <span className="block text-[13px] font-medium text-ink-100">{label}</span>
                        <span className="block text-[11.5px] text-ink-400">
                          {typeof puntos[key] === "number" ? `Puntaje ${puntos[key]}%` : "Sin puntaje todavía"}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        {typeof count === "number" ? (
                          <span className={clsx("text-[24px] font-semibold leading-none", count > 0 ? "text-warning-500" : "text-success-500")}>
                            {count}
                          </span>
                        ) : (
                          <span className="text-[12px] text-ink-400">No medido</span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="text-[12px] text-ink-400">
                {detalle.servicios > 0
                  ? `Sumado de ${detalle.servicios} ${detalle.servicios === 1 ? "servicio" : "servicios"} · ${Math.round(detalle.km).toLocaleString("es-AR")} km`
                  : "Todavía no hay servicios con datos de manejo este mes."}
                {detalle.serviciosSinCalcular > 0 && ` · ${detalle.serviciosSinCalcular} por calcular`}
              </p>

              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-semibold text-ink-200">Excesos de velocidad (más de {detalle.umbralKmh} km/h)</span>
                {detalle.excesosVelocidad.length === 0 ? (
                  <p className="text-[13px] text-ink-300">Sin excesos registrados este mes.</p>
                ) : (
                  <div className="flex flex-col divide-y divide-line/10 rounded-2xl bg-line/[0.04]">
                    {detalle.excesosVelocidad.map((e) => (
                      <div key={e.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]">
                        <span className="text-ink-200">
                          {formatDateTime(e.occurredAt)} · {e.targa}
                        </span>
                        <span className="font-semibold text-danger-500">{Math.round(e.speedKmh)} km/h</span>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-[11.5px] text-ink-400">El sistema guarda los excesos de los últimos {detalle.retencionDias} días.</p>
              </div>
            </>
          )}
        </Seccion>

        {multas.length === 0 && (
          <Seccion titulo="Multas">
            <p className="text-[13px] text-ink-300">No tienes multas enviadas por la oficina.</p>
          </Seccion>
        )}
      </div>
    </SheetModal>
  );
};
