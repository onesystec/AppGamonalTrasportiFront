import clsx from "clsx";
import { AlertTriangleIcon, CheckCircleIcon, ChevronRightIcon, ClockIcon, RouteIcon } from "../ui/icons";

const XCircleIcon = (props) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...props}
  >
    <circle cx="12" cy="12" r="9" />
    <path d="m9 9 6 6M15 9l-6 6" />
  </svg>
);

const TONES = {
  blue: { box: "border-accent-400/40", icon: "bg-accent-500/15 text-accent-400", value: "text-accent-300" },
  amber: { box: "border-warning-500/40", icon: "bg-warning-500/15 text-warning-500", value: "text-warning-500" },
  green: { box: "border-success-500/40", icon: "bg-success-500/15 text-success-500", value: "text-success-500" },
  red: { box: "border-danger-500/40", icon: "bg-danger-500/15 text-danger-500", value: "text-danger-500" },
};

const Tile = ({ label, value, tone, icon: Icon }) => {
  const t = TONES[tone];
  return (
    <div className={clsx("flex items-center gap-2 rounded-2xl border bg-line/[0.03] px-2.5 py-3.5", t.box)}>
      <span className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", t.icon)}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 leading-tight">
        <span className="block text-[10px] font-medium uppercase tracking-tight text-ink-300">{label}</span>
        <span className={clsx("block text-[30px] font-semibold leading-none", t.value)}>{value}</span>
        <span className="mt-0.5 block text-[12px] text-ink-300">{value === 1 ? "servicio" : "servicios"}</span>
      </div>
    </div>
  );
};

// Registros sin sustentar (peajes y carburante) del mes. Con 1 o mas parpadea en rojo como una emergencia. Al tocarlo se abren los
// servicios pendientes (no la lista completa). `data` = { registros, otrosMeses } o null mientras carga.
const SinSustentarTile = ({ data, atrasados, onOpen }) => {
  const n = (data?.registros ?? 0) + atrasados;
  const alerta = n > 0;
  const texto = alerta && "alarma-texto";
  const Icon = alerta ? AlertTriangleIcon : CheckCircleIcon;
  const tone = TONES[alerta ? "red" : "green"];
  const otros = data?.otrosMeses?.registros ?? 0;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      className={clsx("flex items-center gap-2 rounded-2xl border bg-line/[0.03] px-2.5 py-3.5 text-left", data ? tone.box : "border-line/15", alerta && "sin-sustentar-alarma")}
    >
      <span className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", tone.icon, texto)}>
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className={clsx("block text-[10.5px] font-medium uppercase tracking-normal text-ink-300", texto)}>Sin sustentar</span>
        <span className={clsx("block text-[30px] font-semibold leading-none", data ? tone.value : "text-ink-400", texto)}>{data ? n : "—"}</span>
        <span className={clsx("mt-0.5 block text-[12px] text-ink-300", texto)}>
          {alerta ? (n === 1 ? "registro" : "registros") : otros > 0 ? `${otros} en otros meses` : "todo al día"}
        </span>
      </span>
    </button>
  );
};

// Toda la tarjeta abre el modal con los servicios del mes (pendientes e historial); "Sin sustentar" abre solo lo pendiente.
export const ResumenServiciosCard = ({ counts, monthLabel, sinSustentar, atrasados = 0, onOpen, onOpenPendientes }) => (
  <section onClick={onOpen} className="glass-surface cursor-pointer rounded-3xl p-5 transition sm:p-7">
    <h2 className="flex items-center gap-3 text-[20px] font-semibold text-ink-50">
      <RouteIcon className="h-6 w-6 text-accent-400" />
      Mis servicios
      <span className="ml-auto text-[13px] font-medium text-ink-400">{monthLabel}</span>
    </h2>

    <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
      <SinSustentarTile data={sinSustentar} atrasados={atrasados} onOpen={onOpenPendientes} />
      <Tile label="Pendientes" value={counts.pendientes} tone="amber" icon={ClockIcon} />
      <Tile label="Completados" value={counts.completados} tone="green" icon={CheckCircleIcon} />
      <Tile label="Cancelados" value={counts.cancelados} tone="red" icon={XCircleIcon} />
    </div>

    <button type="button" className="mt-4 flex w-full items-center justify-between gap-3 text-[14px] font-medium text-accent-400">
      <span className="flex items-center gap-2.5">
        <ClockIcon className="h-5 w-5" />
        Ver mis servicios del mes &rarr;
      </span>
      <ChevronRightIcon className="h-5 w-5 text-ink-400" />
    </button>
  </section>
);
