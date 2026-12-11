import clsx from "clsx";
import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { AsistenciaCalendario } from "../../components/finanzas/AsistenciaCalendario";
import { CategoriaPagoCard } from "../../components/finanzas/CategoriaPagoCard";
import { MonthSelector } from "../../components/finanzas/MonthSelector";
import { MancatoKpi } from "../../components/mancato/MancatoKpi";
import { Alert } from "../../components/ui/Alert";
import { Avatar } from "../../components/ui/Avatar";
import { Button } from "../../components/ui/Button";
import { PageLoader } from "../../components/ui/PageLoader";
import { Spinner } from "../../components/ui/Spinner";
import {
  CheckCircleIcon,
  ChevronRightIcon,
  ClockIcon,
  CloseIcon,
  DownloadIcon,
  EuroIcon,
  FileTextIcon,
  RouteIcon,
  SearchIcon,
  UsersIcon,
  AlertTriangleIcon,
} from "../../components/ui/icons";
import { useAuth } from "../../context/AuthContext";
import { parseApiError } from "../../lib/api";
import { calcularCategoria } from "../../lib/categoriaPago";
import { GRUPO_LABELS } from "../../lib/constants";
import { buildFullCsv, downloadCsv } from "../../lib/csv";
import { canManageFinance } from "../../lib/financeAccess";
import { COSTO_COLORS, currentMonth } from "../../lib/finanzas";
import { getCategoriasPagoRequest, getPagosChoferesRequest } from "../../lib/finanzas.api";
import { formatCurrency, formatDate, formatKm } from "../../lib/format";
import { formatHours } from "../../lib/horas";
import { downloadPagoChoferPdf } from "../../lib/pagoChoferExport";
import { getCalendarioRequest } from "../../lib/permisos.api";
import { listUsersRequest } from "../../lib/users.api";

// Resumen del mes de TODOS los choferes en una sola tabla: km, servicios, horas de manejo, esperas, reperibilita,
// dias trabajados / no trabajados y el pago con el calculo por categoria (nuevo factor). Al hacer click en un chofer
// se abre su detalle del mes (calculo editable, asistencia y servicios). Solo lectura de lo mismo que Pago a choferes:
// no cambia ningun calculo ni otro modulo.

const ORDEN_GRUPOS = ["ROMA", "MILANO_NORD", "MILANO_SUD", "FARMACIA", "SOCIEDAD", "SIN_GRUPO"];
const grupoLabel = (g) => (g === "SIN_GRUPO" ? "Sin grupo" : GRUPO_LABELS[g] ?? g);
const nf = (v, d = 1) => Number(v || 0).toLocaleString("es-AR", { maximumFractionDigits: d });
const csvNum = (v) => String(Math.round((Number(v) || 0) * 100) / 100).replace(".", ",");
const normalize = (text) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

// Horas manejadas: desde el pago por km son km / km-h; antes, las horas de jornada declaradas.
const horasManejadas = (d) => (Number(d.horasManejo) > 0 ? Number(d.horasManejo) : Number(d.horas) || 0);

const CONCURRENCIA = 4;

const CATEGORIA_COLOR = {
  JUNIOR: "bg-sky-500/15 text-sky-400",
  SENIOR: "bg-violet-500/15 text-violet-400",
  MASTER: "bg-amber-500/15 text-amber-400",
};

const CategoriaChip = ({ calc }) => (
  <span
    className={clsx("rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide", CATEGORIA_COLOR[calc.categoria.value])}
    title={calc.categoriaManual ? "Categoría elegida a mano" : "Categoría por los km del mes"}
  >
    {calc.categoria.label}
    {calc.categoriaManual && " ✎"}
  </span>
);

// ---------------------------------------------------------------------------------------------- detalle (panel lateral)

const Dato = ({ label, value, sub, tone }) => (
  <div className="rounded-xl border border-line/10 bg-line/[0.04] px-3.5 py-3">
    <span className="block text-[11px] font-medium uppercase tracking-wide text-ink-400">{label}</span>
    <span className={clsx("mt-0.5 block text-[17px] font-semibold", tone === "bad" ? "text-danger-500" : "text-ink-50")}>{value}</span>
    {sub && <span className="block truncate text-[11.5px] text-ink-400" title={sub}>{sub}</span>}
  </div>
);

const ServiciosDelMes = ({ servicios }) => {
  if (!servicios) return null;
  const lista = servicios.filter((s) => !s.incluidoEnViaje || Number(s.km) > 0);
  return (
    <details className="group overflow-hidden rounded-xl border border-line/10">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 bg-line/[0.05] px-4 py-2.5 text-[12px] font-semibold uppercase tracking-wide text-ink-300 hover:text-ink-100">
        <span>
          Servicios del mes <span className="ml-1 normal-case tracking-normal text-ink-400">{servicios.length}</span>
        </span>
        <ChevronRightIcon className="h-4 w-4 transition-transform group-open:rotate-90" />
      </summary>
      {lista.length === 0 ? (
        <p className="px-4 py-3 text-[13px] text-ink-400">Sin servicios pagables en el mes.</p>
      ) : (
        <div className="max-h-[360px] overflow-y-auto">
          <table className="w-full text-[12.5px]">
            <thead className="sticky top-0 bg-background text-left text-[11px] uppercase tracking-wide text-ink-400">
              <tr>
                <th className="px-4 py-2 font-medium">Fecha</th>
                <th className="px-2 py-2 font-medium">Servicio</th>
                <th className="px-2 py-2 text-right font-medium">Km</th>
                <th className="px-2 py-2 text-right font-medium">Manejo</th>
                <th className="px-4 py-2 text-right font-medium">Espera</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((s) => (
                <tr key={s.id} className="border-t border-line/10">
                  <td className="whitespace-nowrap px-4 py-2 text-ink-300">{formatDate(s.fecha)}</td>
                  <td className="px-2 py-2">
                    <span className="block text-ink-100">
                      {s.cliente ?? "—"}
                      {s.reperibilidad && (
                        <span className="ml-1.5 rounded bg-violet-500/15 px-1.5 py-px text-[10.5px] font-semibold text-violet-400">Reperibilità</span>
                      )}
                    </span>
                    <span className="block truncate text-[11.5px] text-ink-400">
                      {s.codigo ? `${s.codigo} · ` : ""}
                      {s.destinazione ?? ""}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-right text-ink-100">{Number(s.km) > 0 ? nf(s.km, 0) : "—"}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-right text-ink-100">{Number(s.horasManejo) > 0 ? formatHours(s.horasManejo) : "—"}</td>
                  <td className="whitespace-nowrap px-4 py-2 text-right text-ink-100">{Number(s.esperaHoras) > 0 ? formatHours(s.esperaHoras) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
};

const DetalleChofer = ({ fila, month, reglas, onClose, onCategoriaSaved }) => {
  const { driver, user, calc, servicios, manual } = fila;
  const [pdf, setPdf] = useState({ loading: false, error: "" });

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const descargarPdf = async () => {
    setPdf({ loading: true, error: "" });
    try {
      const lista = servicios ?? (await getPagosChoferesRequest({ month, driverId: driver.driverId })).servicios ?? [];
      const calendario = (await getCalendarioRequest({ month, driverId: driver.driverId }).catch(() => null))?.days ?? null;
      await downloadPagoChoferPdf(
        {
          driver,
          servicios: lista,
          reglas,
          month,
          kmh: driver.kmhPago?.valor ?? reglas.kmBloque,
          categoria: calcularCategoria(driver, manual ?? {}, lista),
          calendario,
        },
        { asistencia: true, calculo: true, entregas: true }
      );
      setPdf({ loading: false, error: "" });
    } catch (err) {
      setPdf({ loading: false, error: parseApiError(err).message || "No se pudo generar el PDF" });
    }
  };

  const a = driver.asistencia;

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button type="button" aria-label="Cerrar" onClick={onClose} className="absolute inset-0 bg-backdrop backdrop-blur-sm" />
      <aside className="glass-surface relative z-10 flex h-full w-full max-w-3xl flex-col bg-background sm:rounded-l-3xl">
        <div className="flex items-start gap-4 border-b border-line/10 px-5 py-4">
          <Avatar user={user ?? { nombre: driver.nombre }} className="h-12 w-12 text-[15px]" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[18px] font-semibold text-ink-50">{driver.nombre}</h2>
            <p className="flex flex-wrap items-center gap-2 text-[12.5px] text-ink-400">
              <span>{grupoLabel(user?.grupo ?? "SIN_GRUPO")}</span>
              <CategoriaChip calc={calc} />
              <span>Factor {calc.factor}</span>
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className="text-right text-[11px] font-medium uppercase tracking-wide text-ink-400">
              A recibir
              <span className="block text-[22px] font-bold normal-case tracking-normal text-ink-50">{formatCurrency(calc.resultado)}</span>
            </span>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg p-1.5 text-ink-300 hover:bg-line/10 hover:text-ink-50">
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        {/* min-h-0 + flex-1: el contenido se desplaza hacia abajo; shrink-0: ningun bloque (calendario, calculo) se recorta. */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-5 py-4 pb-8 [&>*]:shrink-0">
          <div className="flex justify-end">
            <Button variant="ghost" className="w-auto! px-3! py-1.5! text-[12.5px]!" loading={pdf.loading} onClick={descargarPdf}>
              {!pdf.loading && <FileTextIcon className="h-4 w-4" />}
              PDF de pago del mes
            </Button>
          </div>
          <Alert>{pdf.error}</Alert>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Dato label="Kilómetros" value={formatKm(driver.km)} sub={`Meta ${calc.categoria.label}: ${nf(calc.categoria.metaKm, 0)} km`} />
            <Dato label="Servicios" value={driver.servicios} sub={driver.serviciosSinDato > 0 ? `${driver.serviciosSinDato} sin km/horas` : undefined} />
            <Dato label="Horas manejadas" value={formatHours(horasManejadas(driver))} sub={driver.kmhPago?.valor ? `km ÷ ${driver.kmhPago.valor}` : undefined} />
            <Dato
              label="Esperas"
              value={formatHours(driver.esperaHoras)}
              sub={driver.esperaPendienteHoras > 0 ? `${nf(driver.esperaPendienteHoras)} h por aprobar` : "Aprobadas"}
            />
            <Dato
              label="Reperibilità"
              value={`${driver.salidasReperibilidad} ${driver.salidasReperibilidad === 1 ? "salida" : "salidas"}`}
              sub={`${driver.salidasNoche ?? 0} de noche · ${formatCurrency(calc.valores.reperibilidad)}`}
            />
            <Dato label="Días trabajados" value={a ? a.trabajados : "—"} sub={a?.descansos ? `${a.descansos} de descanso` : undefined} />
            <Dato label="Días no trabajados" value={a ? a.noTrabajados : "—"} sub="Faltas sin justificar" tone={a?.noTrabajados > 0 ? "bad" : undefined} />
            <Dato label="Justificados" value={a ? a.justificados : "—"} sub="Permisos aprobados" />
          </div>

          <div className="overflow-hidden rounded-xl border border-line/10">
            <div className="bg-line/[0.05] px-4 py-2.5 text-[12px] font-semibold uppercase tracking-wide text-ink-300">
              Objetivos del mes {calc.cumple ? "· cumple (factor 85)" : "· no cumple (factor 95)"}
            </div>
            {calc.objetivos.map((o) => (
              <div key={o.clave} className="flex items-center justify-between gap-3 border-t border-line/10 px-4 py-2.5 text-[13px]">
                <span className="flex items-center gap-2 text-ink-100">
                  {o.ok ? <CheckCircleIcon className="h-4 w-4 text-success-500" /> : <AlertTriangleIcon className="h-4 w-4 text-warning-500" />}
                  {o.label}
                </span>
                <span className="text-right text-ink-300">
                  {o.real} <span className="text-ink-400">(meta {o.meta})</span>
                </span>
              </div>
            ))}
          </div>

          {servicios ? (
            <CategoriaPagoCard
              key={JSON.stringify(manual ?? null)}
              driver={driver}
              month={month}
              manual={manual}
              servicios={servicios}
              onSaved={onCategoriaSaved}
            />
          ) : (
            <div className="flex items-center gap-2 px-1 text-[13px] text-ink-400">
              <Spinner className="h-4 w-4" /> Cargando el cálculo...
            </div>
          )}

          <AsistenciaCalendario driverId={driver.driverId} month={month} servicios={servicios} />

          <ServiciosDelMes servicios={servicios} />
        </div>
      </aside>
    </div>
  );
};

// ---------------------------------------------------------------------------------------------- pagina

// El importe que de verdad se paga (driver.total, del servidor) manda sobre el que arma la pantalla: asi todo el sistema suma lo mismo.
const conPagoReal = (calc, driver) => (driver.pagoPorCategoria && Number.isFinite(Number(driver.total)) ? { ...calc, resultado: Number(driver.total) } : calc);

export const ResumenChoferesPage = () => {
  const { user } = useAuth();
  const isPrivileged = canManageFinance(user);

  const [month, setMonth] = useState(currentMonth);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [categorias, setCategorias] = useState({});
  const [usuarios, setUsuarios] = useState({});
  // driverId -> servicios del mes (para separar las navette WIZZ en el calculo, igual que Pago a choferes).
  const [servicios, setServicios] = useState({});
  const [busqueda, setBusqueda] = useState("");
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    if (!isPrivileged) return undefined;
    let cancelled = false;
    listUsersRequest()
      .then((list) => !cancelled && setUsuarios(Object.fromEntries((list ?? []).map((u) => [u.id, u]))))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isPrivileged]);

  useEffect(() => {
    if (!isPrivileged) return undefined;
    let cancelled = false;
    setData(null);
    setError("");
    setServicios({});
    setCategorias({});
    Promise.all([getPagosChoferesRequest({ month }), getCategoriasPagoRequest({ month }).catch(() => [])])
      .then(async ([pagos, cats]) => {
        if (cancelled) return;
        setData(pagos);
        setCategorias(Object.fromEntries((cats ?? []).map((row) => [row.driverId, row])));
        // Servicios de cada chofer, de a pocos a la vez.
        const ids = pagos.porChofer.map((d) => d.driverId);
        for (let i = 0; i < ids.length && !cancelled; i += CONCURRENCIA) {
          const lote = ids.slice(i, i + CONCURRENCIA);
          const res = await Promise.all(
            lote.map((id) =>
              getPagosChoferesRequest({ month, driverId: id })
                .then((r) => [id, r.servicios ?? []])
                .catch(() => [id, []])
            )
          );
          if (!cancelled) setServicios((prev) => ({ ...prev, ...Object.fromEntries(res) }));
        }
      })
      .catch((err) => !cancelled && setError(parseApiError(err).message));
    return () => {
      cancelled = true;
    };
  }, [month, isPrivileged]);

  const filas = useMemo(() => {
    if (!data) return [];
    return data.porChofer.map((driver) => {
      const manual = categorias[driver.driverId];
      const svc = servicios[driver.driverId] ?? null;
      const u = usuarios[driver.driverId] ?? null;
      return {
        driver,
        user: u,
        grupo: u?.grupo ?? "SIN_GRUPO",
        manual,
        servicios: svc,
        cargando: !svc,
        // Desde Octubre 2026 lo que se paga lo calcula el servidor (el mismo calculo por categoria + los trabajos adicionales aprobados): se muestra ese importe.
        calc: conPagoReal(calcularCategoria(driver, manual ?? {}, svc), driver),
      };
    });
  }, [data, categorias, servicios, usuarios]);

  if (!isPrivileged) return <Navigate to="/finanzas" replace />;

  const filtradas = filas.filter((f) => normalize(f.driver.nombre).includes(normalize(busqueda.trim())));
  const grupos = ORDEN_GRUPOS.concat([...new Set(filtradas.map((f) => f.grupo))].filter((g) => !ORDEN_GRUPOS.includes(g)))
    .map((g) => ({
      grupo: g,
      filas: filtradas.filter((f) => f.grupo === g).sort((a, b) => b.calc.resultado - a.calc.resultado),
    }))
    .filter((g) => g.filas.length > 0);

  const suma = (fn, lista = filas) => lista.reduce((s, f) => s + (Number(fn(f)) || 0), 0);
  const cargandoPagos = filas.some((f) => f.cargando);
  const selected = filas.find((f) => f.driver.driverId === selectedId) ?? null;

  const exportar = () => {
    const columnas = [
      "Grupo", "Chofer", "Categoría", "Factor", "Km", "Servicios", "Horas manejadas", "Horas espera", "Salidas reperibilità",
      "Días trabajados", "Días no trabajados", "Días justificados", "Conducción", "Navette WIZZ", "Reperibilità (EUR)", "Esperas (EUR)",
      "Disponibilidad", "Productividad", "Ajuste", "Pago a recibir",
    ];
    const rows = grupos.flatMap((g) =>
      g.filas.map(({ driver: d, calc: c }) => [
        grupoLabel(g.grupo), d.nombre, c.categoria.label, c.factor, csvNum(d.km), d.servicios, csvNum(horasManejadas(d)), csvNum(d.esperaHoras),
        d.salidasReperibilidad, d.asistencia?.trabajados ?? "", d.asistencia?.noTrabajados ?? "", d.asistencia?.justificados ?? "",
        csvNum(c.valores.conduccion), csvNum(c.filas.find((x) => x.clave === "navettas")?.valor ?? 0), csvNum(c.valores.reperibilidad),
        csvNum(c.valores.esperas), csvNum(c.valores.disponibilidad), csvNum(c.valores.productividad), csvNum(c.valores.ajuste), csvNum(c.resultado),
      ])
    );
    downloadCsv(`Resumen_choferes_${month}.csv`, buildFullCsv({ columnas, filas: rows }));
  };

  const th = "px-3 py-2.5 text-right text-[11px] font-medium uppercase tracking-wide text-ink-400 whitespace-nowrap";
  const td = "px-3 py-2.5 text-right text-[13px] text-ink-100 whitespace-nowrap";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-[14px] text-ink-300">
          Todos los choferes del mes: km, servicios, horas, reperibilità, asistencia y el pago con el cálculo por categoría (nuevo factor). Haz click
          en un chofer para ver su detalle.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" className="w-auto!" disabled={!filas.length || cargandoPagos} onClick={exportar}>
            <DownloadIcon className="h-4 w-4" />
            Excel (CSV)
          </Button>
          <MonthSelector month={month} onChange={setMonth} />
        </div>
      </div>

      <Alert>{error}</Alert>
      {!data && !error && <PageLoader />}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <MancatoKpi
              icon={EuroIcon}
              label="Total a pagar (nuevo factor)"
              value={cargandoPagos ? "…" : formatCurrency(suma((f) => f.calc.resultado))}
              detail={`${filas.length} choferes`}
              color={COSTO_COLORS.pagoChoferes}
            />
            <MancatoKpi icon={RouteIcon} label="Km del mes" value={formatKm(suma((f) => f.driver.km))} detail={`${suma((f) => f.driver.servicios)} servicios`} color="#2f8dff" />
            <MancatoKpi
              icon={ClockIcon}
              label="Horas manejadas"
              value={formatHours(suma((f) => horasManejadas(f.driver)))}
              detail={`${formatHours(suma((f) => f.driver.esperaHoras))} de espera`}
              color="#22d3ee"
            />
            <MancatoKpi
              icon={UsersIcon}
              label="Reperibilità"
              value={`${suma((f) => f.driver.salidasReperibilidad)} salidas`}
              detail={`${suma((f) => f.driver.asistencia?.noTrabajados ?? 0)} faltas sin justificar en total`}
              color="#a78bfa"
            />
          </div>

          {cargandoPagos && (
            <p className="flex items-center gap-2 text-[12.5px] text-ink-400">
              <Spinner className="h-4 w-4" />
              Calculando el pago de cada chofer ({Object.keys(servicios).length} de {filas.length})...
            </p>
          )}

          {filas.length === 0 ? (
            <p className="px-1 py-6 text-[14px] text-ink-400">No hay choferes con servicios en este mes.</p>
          ) : (
            <section className="glass-surface overflow-hidden rounded-2xl">
              <div className="border-b border-line/10 p-3">
                <div className="relative max-w-sm">
                  <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                  <input
                    type="search"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar chofer..."
                    aria-label="Buscar chofer"
                    className="glass-input w-full rounded-xl py-2.5 pl-9 pr-3 text-[14px] text-ink-50"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1080px]">
                  <thead>
                    <tr className="border-b border-line/10">
                      <th className={clsx(th, "text-left!")}>Chofer</th>
                      <th className={th}>Km</th>
                      <th className={th}>Servicios</th>
                      <th className={th}>Horas manejo</th>
                      <th className={th}>Esperas</th>
                      <th className={th}>Reperibilità</th>
                      <th className={th}>Días trab.</th>
                      <th className={th}>Días no trab.</th>
                      <th className={th}>Factor</th>
                      <th className={th}>Pago a recibir</th>
                      <th className="w-8" />
                    </tr>
                  </thead>
                  {grupos.map((g) => (
                    <tbody key={g.grupo}>
                      <tr className="bg-line/[0.05]">
                        <td colSpan={9} className="px-3 py-2 text-[12px] font-semibold uppercase tracking-wide text-ink-300">
                          {grupoLabel(g.grupo)} <span className="ml-1 font-normal normal-case text-ink-400">· {g.filas.length}</span>
                        </td>
                        <td className="px-3 py-2 text-right text-[12.5px] font-semibold text-ink-200">
                          {g.filas.some((f) => f.cargando) ? "…" : formatCurrency(suma((f) => f.calc.resultado, g.filas))}
                        </td>
                        <td />
                      </tr>
                      {g.filas.map((f) => {
                        const d = f.driver;
                        const a = d.asistencia;
                        return (
                          <tr
                            key={d.driverId}
                            onClick={() => setSelectedId(d.driverId)}
                            className="cursor-pointer border-t border-line/10 transition-colors hover:bg-line/[0.06]"
                          >
                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-3">
                                <Avatar user={f.user ?? { nombre: d.nombre }} className="h-9 w-9 text-[12px]" />
                                <div className="min-w-0">
                                  <span className="block truncate text-[13.5px] font-medium text-ink-50">{d.nombre}</span>
                                  <CategoriaChip calc={f.calc} />
                                </div>
                              </div>
                            </td>
                            <td className={td}>{nf(d.km, 0)}</td>
                            <td className={td}>{d.servicios}</td>
                            <td className={td}>{formatHours(horasManejadas(d))}</td>
                            <td className={td}>{d.esperaHoras > 0 ? formatHours(d.esperaHoras) : "—"}</td>
                            <td className={td}>{d.salidasReperibilidad}</td>
                            <td className={td}>{a ? a.trabajados : "—"}</td>
                            <td className={clsx(td, a?.noTrabajados > 0 && "font-semibold text-danger-500!")}>{a ? a.noTrabajados : "—"}</td>
                            <td className={td}>
                              <span className={clsx(f.calc.factor === 85 ? "text-success-500" : "text-warning-500")}>{f.calc.factor}</span>
                            </td>
                            <td className={clsx(td, "text-[14px] font-semibold text-ink-50!")}>
                              {f.cargando ? <Spinner className="ml-auto h-4 w-4" /> : formatCurrency(f.calc.resultado)}
                            </td>
                            <td className="pr-3 text-ink-400">
                              <ChevronRightIcon className="h-4 w-4" />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  ))}
                  <tfoot>
                    <tr className="border-t border-line/20 bg-line/[0.06]">
                      <td className="px-3 py-3 text-[13px] font-semibold text-ink-50">Total</td>
                      <td className={clsx(td, "font-semibold")}>{nf(suma((f) => f.driver.km, filtradas), 0)}</td>
                      <td className={clsx(td, "font-semibold")}>{suma((f) => f.driver.servicios, filtradas)}</td>
                      <td className={clsx(td, "font-semibold")}>{formatHours(suma((f) => horasManejadas(f.driver), filtradas))}</td>
                      <td className={clsx(td, "font-semibold")}>{formatHours(suma((f) => f.driver.esperaHoras, filtradas))}</td>
                      <td className={clsx(td, "font-semibold")}>{suma((f) => f.driver.salidasReperibilidad, filtradas)}</td>
                      <td className={clsx(td, "font-semibold")}>{suma((f) => f.driver.asistencia?.trabajados ?? 0, filtradas)}</td>
                      <td className={clsx(td, "font-semibold")}>{suma((f) => f.driver.asistencia?.noTrabajados ?? 0, filtradas)}</td>
                      <td />
                      <td className={clsx(td, "text-[15px] font-bold text-ink-50!")}>
                        {cargandoPagos ? "…" : formatCurrency(suma((f) => f.calc.resultado, filtradas))}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          )}

          <p className="text-[12px] text-ink-400">
            El pago a recibir es el cálculo por categoría de Pago a choferes (Junior / Senior / Master, factor 85 si cumple los objetivos, 95 si no),
            con los ajustes a mano que se hayan guardado. Las navette WIZZ se pagan a tarifa fija.
          </p>
        </>
      )}

      {selected && (
        <DetalleChofer
          key={`${selected.driver.driverId}-${month}`}
          fila={selected}
          month={month}
          reglas={data.reglas}
          onClose={() => setSelectedId(null)}
          onCategoriaSaved={(driverId, row) => setCategorias((prev) => ({ ...prev, [driverId]: row }))}
        />
      )}
    </div>
  );
};
