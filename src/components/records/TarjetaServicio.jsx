import clsx from "clsx";
import { Link, useLocation } from "react-router-dom";
import { AplicativoDhl } from "./AplicativoDhl";
import { AreaBadge } from "./AreaBadge";
import { choferSinAsignar, vehiculoSinAsignar } from "./CeldaAsignable";
import { CeldaMilano } from "./CeldaMilano";
import { DesvioChip } from "./DesvioChip";
import { FaltaDato } from "./FaltaDato";
import { FaltantesChips, hasFaltantes } from "./FaltantesPanel";
import { ViajeChip } from "./ViajeChip";
import { StatusBadge } from "../ui/StatusBadge";
import { horaSalidaGiro } from "../../lib/giro";
import { useT } from "../../i18n";
import { salidaPorDefectoLabel, TERMINADOS_STATUSES } from "../../lib/constants";
import { datosFaltantes } from "../../lib/datosFaltantes";
import { formatTimeRemaining } from "../../lib/format";
import { AREAS_BY_KEY, classifyRecord } from "../../lib/recordAreas";

export const horaRoma = (value) => new Date(value).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
export const diaRoma = (value) => new Date(value).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", timeZone: "Europe/Rome" });
export const mercanciaDe = (r) =>
  [r.merceBultos != null && `${r.merceBultos} bulto${r.merceBultos === 1 ? "" : "s"}`, r.mercePesoKg != null && `${r.mercePesoKg} kg`, r.merceDimensiones].filter(Boolean);

// Un servicio en el celular: lo importante de la fila, sin deslizar a los lados, y el boton para poner el chofer.
// La parte de arriba abre el servicio; el pie (chofer y bollas) no.
export const TarjetaServicio = ({ record, soloLectura, bollas, onElegirChofer }) => {
  const t = useT();
  const location = useLocation();
  const area = AREAS_BY_KEY[classifyRecord(record)];
  const faltan = datosFaltantes(record);
  const terminado = TERMINADOS_STATUSES.includes(record.estado);
  const vencido = !terminado && record.eta && new Date(record.eta) < new Date();
  const otroDia = record.eta && record.fechaServicio && diaRoma(record.eta) !== diaRoma(record.fechaServicio);
  const sinChofer = choferSinAsignar(record);
  // Un servicio entregado o anulado ya no se reasigna desde la lista.
  const editable = !soloLectura && !terminado;
  const retiro = record.salida?.direccion || salidaPorDefectoLabel(record.spedizzione, record.extrasPiazzaZona);
  const horaSalida = horaSalidaGiro(record);
  const datos = [
    !faltan.cliente && record.client?.nombre,
    record.kilometros ? `${Math.round(record.kilometros)} km` : null,
    !faltan.codigo && (record.shipment || record.codigo),
    ...mercanciaDe(record),
  ].filter(Boolean);
  const chips = [...faltan.etiquetas];
  const esperaAceptar = !sinChofer && !terminado && ["PENDIENTE", "VEHICULO_PENDIENTE"].includes(record.aceptacionChofer);

  const contenido = (
    <>
      <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
        <span className="flex shrink-0 items-center gap-2">
          {faltan.eta ? (
            <FaltaDato>Falta ETA</FaltaDato>
          ) : (
            <span className={clsx("text-[22px] font-semibold leading-none", vencido ? "text-danger-500" : "text-ink-50")}>{record.eta ? horaRoma(record.eta) : "—"}</span>
          )}
          {otroDia && !faltan.eta && <span className="text-[12px] text-ink-300">{diaRoma(record.eta)}</span>}
          <StatusBadge status={record.estado} className="px-2 py-0.5 text-[11px]" />
        </span>
        <span className="flex min-w-0 shrink-0 items-center gap-1.5 text-[12px] font-semibold text-ink-200">
          <AreaBadge areaKey={area.key} size={22} />
          {area.label}
        </span>
      </span>
      {!terminado && record.eta && !faltan.eta && <span className={clsx("mt-1 block text-[12px]", vencido ? "text-danger-500" : "text-ink-400")}>{formatTimeRemaining(record.eta)}</span>}
      <span className="mt-2 line-clamp-2 text-[16px] font-semibold text-ink-50">{record.destinazione || t("cards.noDestination")}</span>
      <span className="mt-0.5 line-clamp-2 text-[13px] text-ink-300">
        {horaSalida ? `${t("cards.pickup")} ${horaSalida} · ` : `${t("cards.pickup")}: `}
        {retiro}
      </span>
      {datos.length > 0 && <span className="mt-1 block truncate text-[12px] text-ink-400">{datos.join(" · ")}</span>}
      <span className="mt-1.5 flex flex-wrap items-center gap-1 empty:hidden">
        {!editable && <AplicativoDhl record={record} />}
        {record.origenApp && <span className="rounded-full bg-accent-500/15 px-2 py-px text-[11px] font-medium text-accent-300">Da {record.origenApp}</span>}
        {chips.filter((c) => c !== "Falta ETA").map((c) => (
          <FaltaDato key={c}>{c}</FaltaDato>
        ))}
        <FaltantesChips faltantes={record.faltantes} />
        <ViajeChip compactado={record.compactado} />
        <DesvioChip recorridoEstado={record.recorridoEstado} />
      </span>
    </>
  );

  return (
    <article className={clsx("rounded-2xl border bg-line/[0.02] p-3", hasFaltantes(record) ? "border-danger-500/50" : "border-line/15")}>
      {soloLectura ? (
        <div>{contenido}</div>
      ) : (
        <Link to={`/records/${record.id}`} state={{ backgroundLocation: location }} className="block">
          {contenido}
        </Link>
      )}
      <div className="mt-2.5 border-t border-line/10 pt-2.5">
        {sinChofer && editable ? (
          <button
            type="button"
            onClick={() => onElegirChofer(record)}
            className="w-full rounded-xl bg-brand py-3 text-[15px] font-semibold text-brand-foreground transition-colors active:bg-brand-light"
          >
            {t("cards.assign")}
          </button>
        ) : (
          <div className="flex items-center justify-between gap-2 text-[13px]">
            <span className="min-w-0 truncate text-ink-100">
              {sinChofer ? t("cards.noDriver") : `${record.driver?.nombre ?? ""} ${record.driver?.apellido ?? ""}`.trim() || "—"}
              {esperaAceptar && <span className="text-warning-500"> · {t("cards.awaiting")}</span>}
              {!esperaAceptar && !sinChofer && !vehiculoSinAsignar(record) && record.vehicle?.targa && <span className="text-ink-400"> · {record.vehicle.targa}</span>}
            </span>
            {editable && (
              <button type="button" onClick={() => onElegirChofer(record)} className="shrink-0 rounded-lg px-2 py-1.5 font-semibold text-accent-400">
                {t("cards.change")}
              </button>
            )}
          </div>
        )}
        {editable && <CeldaMilano record={record} sinChofer={sinChofer} editable />}
        {(record.bollasRetiro ?? 0) + (record.bollasEntrega ?? 0) > 0 && (
          <div className="mt-1.5 flex items-center gap-1 text-[13px] text-ink-300">
            {t("cards.photos")} {bollas}
          </div>
        )}
      </div>
    </article>
  );
};
