import clsx from "clsx";
import { useT } from "../../i18n/index.jsx";
import { currentMonth, shiftMonth } from "../../lib/finanzas";
import { nivelLabel } from "../../lib/roles";
import { AlertTriangleIcon, CheckCircleIcon, ChevronLeftIcon, ChevronRightIcon, RouteIcon, ShieldIcon, TrendIcon } from "../ui/icons";

const km = (value) => `${Math.round(value).toLocaleString("es-AR")} km`;

// Color del estilo de manejo: baja del verde al rojo pasando por amarillo y naranja sin saltos. Puntos
// (porcentaje, tono HSL) entre los que se interpola; hasta 40 es rojo, 60 naranja y desde 80 verde.
const STYLE_STOPS = [
  [0, 2],
  [40, 8],
  [60, 30],
  [72, 62],
  [82, 115],
  [92, 132],
  [100, 140],
];

export const styleColor = (value) => {
  const pct = Math.max(0, Math.min(100, value));
  let hue = STYLE_STOPS[STYLE_STOPS.length - 1][1];
  for (let i = 1; i < STYLE_STOPS.length; i += 1) {
    const [p1, h1] = STYLE_STOPS[i];
    if (pct <= p1) {
      const [p0, h0] = STYLE_STOPS[i - 1];
      hue = h0 + ((h1 - h0) * (pct - p0)) / (p1 - p0);
      break;
    }
  }
  return `${Math.round(hue)} 82% 52%`;
};

const styleVerdict = (value) => {
  if (value >= 85) return "Excelente";
  if (value >= 75) return "Bueno";
  if (value >= 50) return "Regular";
  return "A mejorar";
};

const Tile = ({ label, icon: Icon, accent, children, className, onClick }) => {
  const Root = onClick ? "button" : "div";
  return (
  <Root
    {...(onClick ? { type: "button", onClick } : {})}
    className={clsx(
      "flex min-w-0 flex-col justify-between gap-2 rounded-2xl border bg-line/[0.03] px-3.5 py-3.5",
      onClick && "w-full cursor-pointer text-left transition active:scale-[0.99]",
      className
    )}
    style={accent ? { borderColor: `hsl(${accent} / 0.45)` } : undefined}
  >
    <div className="flex items-center gap-2">
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
        style={accent ? { backgroundColor: `hsl(${accent} / 0.15)`, color: `hsl(${accent})` } : undefined}
      >
        <Icon className="h-4.5 w-4.5" />
      </span>
      <span className="text-[10.5px] font-medium uppercase tracking-normal text-ink-300">{label}</span>
    </div>
    {children}
  </Root>
  );
};

// Registros sin sustentar: con 1 o mas, la tarjeta parpadea en rojo como una emergencia (avisa que puede haber descuentos en
// el pago del mes). Al tocarla se abre "Mis servicios pendientes" para resolverlos. `pendientes` = servicios que piden algo.
export const SinSustentarTile = ({ data, pendientes = 0, onOpen }) => {
  const n = data?.registros ?? 0;
  const red = "0 80% 58%";
  const ok = "142 70% 45%";
  const alerta = n > 0;
  return (
    <Tile
      label="Sin sustentar"
      icon={alerta ? AlertTriangleIcon : CheckCircleIcon}
      accent={data ? (alerta ? red : ok) : null}
      onClick={onOpen}
      className={clsx(alerta && "sin-sustentar-alarma")}
    >
      {data ? (
        <>
          <span
            className={clsx("text-[30px] font-semibold leading-none", alerta && "alarma-texto")}
            style={alerta ? undefined : { color: `hsl(${ok})` }}
          >
            {n}
          </span>
          {alerta ? (
            <>
              <span className="alarma-texto text-[12px] font-bold uppercase leading-snug">
                {n === 1 ? "registro" : "registros"} de peajes o carburante en {data.servicios}{" "}
                {data.servicios === 1 ? "servicio" : "servicios"}
              </span>
              <span className="alarma-texto text-[11.5px] font-medium leading-snug">
                Si no los sustentas, pueden aparecer descuentos no esperados en tu pago del mes. Toca aquí para sustentar →
              </span>
              {data.otrosMeses?.registros > 0 && (
                <span className="alarma-texto text-[11px] font-medium leading-snug">
                  + {data.otrosMeses.registros} en otros meses
                </span>
              )}
            </>
          ) : (
            <>
              <span className="text-[12px] text-ink-300">Todo sustentado este mes</span>
              {data.otrosMeses?.registros > 0 && (
                <span className="text-[11.5px] font-medium text-warning-500">
                  Hay {data.otrosMeses.registros} sin sustentar en otros meses
                </span>
              )}
              {pendientes > 0 && (
                <span className="text-[11.5px] font-medium text-warning-500">
                  {pendientes} {pendientes === 1 ? "servicio pendiente" : "servicios pendientes"} →
                </span>
              )}
            </>
          )}
        </>
      ) : (
        <>
          <span className="text-[30px] font-semibold leading-none text-ink-400">—</span>
          <span className="text-[12px] text-ink-300">Revisando tus servicios…</span>
        </>
      )}
    </Tile>
  );
};

const ProgressBar = ({ pct, color }) => (
  <div className="h-2 overflow-hidden rounded-full bg-line/15">
    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: `hsl(${color})` }} />
  </div>
);

// "< DICIEMBRE >": mes que muestra toda la tarjeta. No deja pasar del mes en curso; el año se ve solo si no es el actual.
const MesSelector = ({ month, onChange }) => {
  const t = useT();
  const isCurrent = month >= currentMonth();
  const year = month.slice(0, 4);
  const showYear = year !== currentMonth().slice(0, 4);
  const arrow =
    "flex h-7 w-7 items-center justify-center rounded-full text-ink-200 transition hover:bg-line/10 active:scale-95 disabled:pointer-events-none disabled:opacity-25";
  return (
    <div className="flex shrink-0 items-center gap-0.5 rounded-full border border-line/15 bg-line/[0.04] px-1 py-0.5">
      <button type="button" aria-label={t("month.prev")} className={arrow} onClick={() => onChange(shiftMonth(month, -1))}>
        <ChevronLeftIcon className="h-4 w-4" />
      </button>
      <span className="min-w-[72px] text-center text-[12.5px] font-semibold uppercase tracking-wide text-ink-50">
        {t(`month.${Number(month.slice(5, 7))}`)}
        {showYear && <span className="ml-1 text-[11px] font-medium text-ink-400">{year}</span>}
      </span>
      <button type="button" aria-label={t("month.next")} className={arrow} disabled={isCurrent} onClick={() => onChange(shiftMonth(month, 1))}>
        <ChevronRightIcon className="h-4 w-4" />
      </button>
    </div>
  );
};

// "Mi rendimiento": avance de la meta de km, km del mes, estilo de manejo (OneSystec, de los ultimos dias) y los
// registros sin sustentar. `estilo` = { puntaje 1-100, dias, calculando } o null mientras carga o si no hay datos. Sale
// solo de las jornadas del propio chofer (no del vehiculo entero, que otros tambien manejan). `sinSustentar` =
// { registros, servicios } (peajes y carburante de servicios hechos que faltan subir o declarar) o null mientras carga.
export const RendimientoCard = ({ month, onMonthChange, progress, estilo: estiloData, sinSustentar, pendientes = 0, onOpenPendientes, onOpenMeta }) => {
  const { meta, km: done = 0, porcentaje, faltan, cumplida, nivel } = progress ?? {};
  const estilo = typeof estiloData?.puntaje === "number" ? Math.round(estiloData.puntaje) : null;
  const goalColor = cumplida ? "142 70% 45%" : "212 90% 60%";
  const styleHsl = estilo != null ? styleColor(estilo) : null;

  return (
    <section className="glass-surface rounded-3xl p-5 sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-3 whitespace-nowrap text-[19px] font-semibold text-ink-50 sm:text-[20px]">
          <TrendIcon className="hidden h-6 w-6 text-accent-400 sm:block" />
          Mi rendimiento
        </h2>
        <MesSelector month={month} onChange={onMonthChange} />
      </div>
      {nivel && (
        <span className="mt-2 inline-block rounded-full bg-accent-500/15 px-3 py-1 text-[12px] font-semibold text-accent-300">
          {nivelLabel(nivel)}
        </span>
      )}

      {/* Mi meta + Km del mes en una sola tarjeta horizontal: al tocarla se abre el modal con las horas de manejo y el resumen de Mis horas. */}
      <button
        type="button"
        onClick={onOpenMeta}
        className="mt-4 flex w-full cursor-pointer items-center gap-4 rounded-2xl border bg-line/[0.03] px-4 py-4 text-left transition active:scale-[0.99]"
        style={{ borderColor: `hsl(${goalColor} / 0.45)` }}
      >
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
          style={{ backgroundColor: `hsl(${goalColor} / 0.15)`, color: `hsl(${goalColor})` }}
        >
          <RouteIcon className="h-5 w-5" />
        </span>

        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-[10.5px] font-medium uppercase tracking-normal text-ink-300">Mi meta</span>
          {!progress ? (
            <span className="text-[12px] text-ink-300">Cargando…</span>
          ) : meta ? (
            <>
              <span className="flex items-baseline gap-2">
                <span className="text-[28px] font-semibold leading-none" style={{ color: `hsl(${goalColor})` }}>
                  {porcentaje}%
                </span>
                <span className="truncate text-[12px] text-ink-300">{cumplida ? "¡Cumplida!" : `de ${km(meta)}`}</span>
              </span>
              <ProgressBar pct={Math.min(100, porcentaje ?? 0)} color={goalColor} />
            </>
          ) : (
            <span className="text-[12px] text-ink-300">Tu meta todavía no está definida</span>
          )}
        </span>

        <span className="flex shrink-0 flex-col items-end gap-0.5 border-l border-line/15 pl-4">
          <span className="text-[10.5px] font-medium uppercase tracking-normal text-ink-300">Km del mes</span>
          <span className="text-[26px] font-semibold leading-none text-accent-300">{Math.round(done).toLocaleString("es-AR")}</span>
          <span className="text-[11.5px] text-ink-300">{meta && !cumplida ? `faltan ${km(faltan)}` : "recorridos"}</span>
        </span>

        <ChevronRightIcon className="h-5 w-5 shrink-0 text-ink-400" />
      </button>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <Tile label="Estilo de manejo" icon={ShieldIcon} accent={styleHsl}>
          {estilo != null ? (
            <>
              <span className="text-[30px] font-semibold leading-none" style={{ color: `hsl(${styleHsl})` }}>
                {estilo}%
              </span>
              <ProgressBar pct={estilo} color={styleHsl} />
              <span className="text-[12px] font-medium" style={{ color: `hsl(${styleHsl})` }}>
                {styleVerdict(estilo)} · {estiloData.dias} días
              </span>
            </>
          ) : (
            <>
              <span className="text-[30px] font-semibold leading-none text-ink-400">—</span>
              <span className="text-[12px] text-ink-300">
                {estiloData?.calculando
                  ? "Calculando tu manejo…"
                  : "Se calcula con el GPS de tus servicios"}
              </span>
            </>
          )}
        </Tile>

        <SinSustentarTile data={sinSustentar} pendientes={pendientes} onOpen={onOpenPendientes} />
      </div>
    </section>
  );
};
