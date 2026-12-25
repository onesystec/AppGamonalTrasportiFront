import clsx from "clsx";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { GlassCard } from "../../components/ui/GlassCard";
import { AreaBadge } from "../../components/records/AreaBadge";
import { ExportRecordsModal } from "../../components/records/ExportRecordsModal";
import {
  ChevronDownIcon,
  CalendarIcon,
  DownloadIcon,
  PlusIcon,
  RouteIcon,
  SearchIcon,
  TrashIcon,
  GridIcon,
  PauseCircleIcon,
  TruckIcon,
  PackageCheckIcon,
  TrayUpIcon,
  CalendarClockIcon,
  BanIcon,
} from "../../components/ui/icons";
import { CalendarioRango } from "../../components/records/CalendarioRango";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import { PageLoader } from "../../components/ui/PageLoader";
import { Select } from "../../components/ui/Select";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { Spinner } from "../../components/ui/Spinner";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { TextField } from "../../components/ui/TextField";
import { useAuth } from "../../context/AuthContext";
import { useRecordChanges } from "../../hooks/useRecordChanges";
import { useDataRefresh } from "../../context/DataRefreshContext";
import { parseApiError } from "../../lib/api";
import {
  APLICATIVO_LABELS,
  EN_PROCESO_STATUSES,
  RECORD_STATUS_OPTIONS,
  TERMINADOS_STATUSES,
  salidaPorDefectoLabel,
} from "../../lib/constants";
import { formatDate, formatTimeRemaining } from "../../lib/format";
import { userAreaKeys } from "../../lib/roles";
import { AREA_ALL, AREAS_BY_KEY, RECORD_AREAS, classifyRecord } from "../../lib/recordAreas";
import { CompactarModal } from "../../components/records/CompactarModal";
import { ImprimirServicios } from "../../components/records/ImprimirServicios";
import { FaltantesChips, hasFaltantes } from "../../components/records/FaltantesPanel";
import { EMPTY_RECORD_FILTERS, RecordFilters, countActiveFilters } from "../../components/records/RecordFilters";
import { ViajeChip } from "../../components/records/ViajeChip";
import { DesvioChip } from "../../components/records/DesvioChip";
import { SolicitudesButton } from "../../components/solicitudes/SolicitudesButton";
import { AsignarModal } from "../../components/records/AsignarModal";
import { BollasModal } from "../../components/records/BollasModal";
import { HojaChofer } from "../../components/records/HojaChofer";
import { diaRoma, horaRoma, TarjetaServicio } from "../../components/records/TarjetaServicio";
import { useEsCelular } from "../../hooks/useEsCelular";
import { useT } from "../../i18n";
import { CeldaChofer, CeldaMatricula } from "../../components/records/CeldaAsignable";
import { ANCHO_PANEL_DETALLE, PanelDetalleServicio } from "../../components/records/PanelDetalleServicio";
import { FaltaDato } from "../../components/records/FaltaDato";
import { datosFaltantes } from "../../lib/datosFaltantes";
import {
  listRecordsByDayRequest,
  listSinAsignarRequest,
  listRecordsByMonthRequest,
  deleteRecordRequest,
  listRecordsRequest,
  listRecordsSummaryByMonthRequest,
  searchRecordsFilteredRequest,
} from "../../lib/records.api";
import { kmRecorrido } from "../../lib/km";
import { AplicativoDhl } from "../../components/records/AplicativoDhl";


// DHL (Milano y Roma) y AB Service se pagan automaticamente: no entran en "Solo sin cobrar" (solo Extras Piazza y Otros).
const AREAS_PAGO_AUTOMATICO = new Set(["dhl-milano", "dhl-roma", "ab-service"]);

const TAB_OPTIONS = [
  { value: "en_proceso", label: "En proceso" },
  { value: "terminados", label: "Terminados" },
];

const TAB_STATUSES = {
  en_proceso: EN_PROCESO_STATUSES,
  terminados: TERMINADOS_STATUSES,
};

// El backend arma los rangos /:year/:month/:day en UTC (buildDateRange). El resumen
// del mes se agrupa client-side, asi que tiene que usar el mismo criterio de "dia"
// (UTC), o el conteo del resumen y lo que trae el fetch puntual de un dia no van a
// coincidir para usuarios en husos horarios distintos a UTC.
const dayKey = (value) => {
  const d = new Date(value);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
};

const monthLabel = (year, month) =>
  new Date(Date.UTC(year, month - 1, 1))
    .toLocaleDateString("es-AR", { month: "long", year: "numeric", timeZone: "UTC" })
    .toUpperCase();
const dayLabel = (value) =>
  new Date(value).toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    timeZone: "UTC",
  });

// "Hoy, 30 de septiembre de 2026" / "Ayer, ..." / "29 de septiembre de 2026".
const longDayLabel = (value) => {
  const text = new Date(value).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const key = dayKey(value);
  if (key === dayKey(new Date())) return `Hoy, ${text}`;
  if (key === dayKey(new Date(Date.now() - 86400000))) return `Ayer, ${text}`;
  return text;
};

const driverName = (record) =>
  record.driver ? `${record.driver.nombre} ${record.driver.apellido}`.trim() : "Sin chofer asignado";

// Servicios que entraron directo desde el portal del cliente: llevan el chofer interno "Sin asignar" hasta que la oficina elige el real.
// Iconos minimalistas de los botones de estado (solo se ven en el movil).
const ICONO_ESTADO = {
  TODOS: GridIcon,
  IN_SOSPESO: PauseCircleIcon,
  IN_CONSEGNA: TruckIcon,
  CONSEGNATO: PackageCheckIcon,
  RITIRATO: TrayUpIcon,
  RISCHEDULATO: CalendarClockIcon,
  ANNULLATO: BanIcon,
};

// Orden de los botones de estado: sigue el recorrido del servicio.
const ORDEN_BOTONES_ESTADO = ["IN_SOSPESO", "RITIRATO", "IN_CONSEGNA", "CONSEGNATO", "RISCHEDULATO", "ANNULLATO"];

const sinChofer = (record) => record.driver?.nombre === "Sin asignar" && !record.driver?.apellido;

// Abrir el modal de asignar chofer y vehiculo desde cualquier fila (las filas son enlaces: el aviso viaja por un evento para no anidar botones dentro de un <a>).
const ASIGNAR_EVENT = "record:asignar";
const pedirAsignar = (e, record) => {
  e.preventDefault();
  e.stopPropagation();
  window.dispatchEvent(new CustomEvent(ASIGNAR_EVENT, { detail: record }));
};
// El chofer de la fila: con el servicio sin asignar es un texto ambar que abre el modal de asignar.
const ChoferCelda = ({ record, className }) =>
  sinChofer(record) ? (
    <span
      role="button"
      tabIndex={0}
      title="Asignar chofer y vehiculo"
      onClick={(e) => pedirAsignar(e, record)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && pedirAsignar(e, record)}
      className={clsx(className, "cursor-pointer font-semibold text-warning-500 underline decoration-dotted underline-offset-2 hover:text-warning-400")}
    >
      Asignar
    </span>
  ) : (
    <span className={className} title={driverName(record)}>
      {driverName(record)}
    </span>
  );

const fmtKm = (km) => Math.round(km).toLocaleString("es-AR");

// Agrupa el resumen (liviano, solo id/fechaServicio/estado) de un mes por dia de
// SERVICIO (no de creacion: un import historico masivo puede crearse todo el mismo
// dia pero corresponder a fechas de servicio bien distintas). Mas reciente primero.
const groupSummaryByDay = (list) => {
  const days = new Map();
  for (const item of list) {
    const dKey = dayKey(item.fechaServicio);
    if (!days.has(dKey)) days.set(dKey, { key: dKey, date: item.fechaServicio, count: 0, faltantes: 0 });
    days.get(dKey).count += 1;
    if (item.faltante) days.get(dKey).faltantes += 1;
  }
  return Array.from(days.values()).sort((a, b) => (a.key < b.key ? 1 : -1));
};

const shiftMonth = ({ year, month }, delta) => {
  const d = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
};

const ChevronIcon = ({ open }) => (
  <svg
    className={`h-4 w-4 shrink-0 text-ink-400 transition-transform ${open ? "rotate-180" : ""}`}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
  >
    <path d="M5 7.5L10 12.5L15 7.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const DisclosureHeader = ({ open, onClick, children, className }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex w-full items-center justify-between gap-2 text-left ${className ?? ""}`}
  >
    {children}
    <ChevronIcon open={open} />
  </button>
);

// state: backgroundLocation - para que App.jsx renderice el detalle como overlay
// sobre esta misma lista (que sigue montada) en vez de reemplazarla, evitando el
// refetch innecesario de volver a esta pantalla (ver App.jsx).
// Recursos Humanos (con el interruptor del Owner) ve esta misma lista pero solo para leer: las filas no abren el detalle (lleva importes y se edita ahi).
const SoloLecturaContext = createContext(false);
// Refresca las listas despues de asignar chofer o vehiculo desde la propia fila.
const RefrescarContext = createContext(() => {});
// Consegna elegida (pantalla dividida con el panel de asignacion). id = null: ninguna, la tabla va completa.
const SeleccionContext = createContext({ id: null, alternar: () => {} });

// Fila o tarjeta que abre el detalle; en solo lectura es un bloque normal, sin enlace.
const FilaEnlace = ({ to, state, className, children }) => {
  const soloLectura = useContext(SoloLecturaContext);
  return soloLectura ? (
    <div className={className}>{children}</div>
  ) : (
    <Link to={to} state={state} className={className}>
      {children}
    </Link>
  );
};

const RecordCard = ({ record }) => {
  const location = useLocation();
  return (
    <FilaEnlace to={`/records/${record.id}`} state={{ backgroundLocation: location }}>
      <GlassCard className={`transition-colors hover:bg-line/[0.08] ${hasFaltantes(record) ? "!border-danger-500/50 !bg-danger-500/[0.08]" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {!datosFaltantes(record).codigo && <span className="text-[13px] font-medium text-ink-400">{record.shipment || record.codigo}</span>}
          <h2 className="mt-0.5 text-[17px] font-medium text-ink-50">{record.destinazione || "Sin destino"}</h2>
          <AplicativoDhl record={record} className="mt-1.5" />
        </div>
        {["PENDIENTE", "VEHICULO_PENDIENTE"].includes(record.aceptacionChofer) && ["IN_SOSPESO", "IN_CONSEGNA", "RITIRATO"].includes(record.estado) ? (
          <span className="rounded bg-warning-500/15 px-2 py-1 text-[11px] font-semibold text-warning-500">
            Por aceptar
          </span>
        ) : <StatusBadge status={record.estado} />}
      </div>

      <p className="mt-2 line-clamp-2 text-[14px] text-ink-300">{record.descripcion}</p>

      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-[13px] text-ink-400">
        <span>Servicio: {formatDate(record.fechaServicio)}</span>
        <span>ETA: {formatDate(record.eta)}</span>
        <span>
          Vehiculo: {record.vehicle?.targa === "SIN-ASIGNAR" ? "al aceptar" : `${record.vehicle?.targa} - ${record.vehicle?.modelo}`}
        </span>
        <span>Cliente: {record.client?.nombre}</span>
      </div>
      {datosFaltantes(record).etiquetas.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {datosFaltantes(record).etiquetas.map((texto) => (
            <FaltaDato key={texto}>{texto}</FaltaDato>
          ))}
        </div>
      )}
      <FaltantesChips faltantes={record.faltantes} className="mt-3" />
      <ViajeChip compactado={record.compactado} className="mt-3" />
      <DesvioChip recorridoEstado={record.recorridoEstado} className="mt-3 ml-2" />
      </GlassCard>
    </FilaEnlace>
  );
};

// Columnas de la tabla de servicios, con las mismas divisiones en el encabezado y en cada fila.
const ROW_GRID =
  "grid min-w-[850px] grid-cols-[minmax(96px,0.9fr)_minmax(100px,0.9fr)_minmax(110px,1.1fr)_minmax(110px,1.2fr)_minmax(76px,0.6fr)_minmax(112px,0.9fr)_minmax(90px,0.8fr)_minmax(104px,0.9fr)_48px] items-stretch divide-x divide-line/10";
// Con el panel de asignacion abierto, la lista se recoge a las columnas esenciales.
const ROW_GRID_COMPACTA =
  "grid min-w-0 grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,0.5fr)_minmax(0,1fr)] items-stretch divide-x divide-line/10";
const COLUMNAS_COMPACTAS = ["Magazzino", "Cliente", "Destinacion", "ETA", "Km", "Chofer"];
const CELDA = "flex min-w-0 flex-col justify-center px-2 py-0.5 leading-tight";
const COLUMNAS = ["Magazzino", "N. referencia", "Retiro", "Entrega", "Cliente", "ETA / estado", "Vehiculo", "Chofer", "Bolla"];

const CompactRowHeader = ({ compacto }) => (
  <div className={`${compacto ? ROW_GRID_COMPACTA : ROW_GRID} border-b-2 border-line/20 bg-line/[0.05] text-[11px] font-semibold uppercase tracking-wide text-ink-400`}>
    {(compacto ? COLUMNAS_COMPACTAS : COLUMNAS).map((c) => (
      <span key={c} className="truncate px-2.5 py-2">
        {c}
      </span>
    ))}
  </div>
);

// Cuantas fotos de bolla tiene (retiro + entrega); la flecha las abre encima de la lista.
const CeldaBollas = ({ record }) => {
  const soloLectura = useContext(SoloLecturaContext);
  const [abierto, setAbierto] = useState(false);
  const boton = useRef(null);
  const cerrar = useCallback(() => setAbierto(false), []);
  const total = (record.bollasRetiro ?? 0) + (record.bollasEntrega ?? 0);
  const texto = <span className={total ? "font-semibold text-success-500" : "text-ink-500"}>{total || "—"}</span>;
  if (soloLectura) return texto;
  return (
    <>
      <button
        ref={boton}
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        aria-label={`Ver bollas (${total})`}
        title={`Retiro: ${record.bollasRetiro ?? 0} · Entrega: ${record.bollasEntrega ?? 0}`}
        className="inline-flex items-center gap-0.5 rounded-lg px-1.5 py-1 transition hover:bg-line/10"
      >
        {texto}
        <ChevronDownIcon className={`h-4 w-4 text-ink-300 transition-transform motion-reduce:transition-none ${abierto ? "rotate-180" : ""}`} />
      </button>
      {abierto && <BollasModal record={record} ancla={boton} onClose={cerrar} />}
    </>
  );
};

// Orden dentro de cada dia: primero sin chofer, despues los pendientes con datos sin completar, los que esperan, los que estan en camino y al
// final lo entregado y anulado.
const rangoPendiente = (r) => {
  if (r.estado === "CONSEGNATO") return 4;
  if (r.estado === "ANNULLATO" || r.estado === "RISCHEDULATO") return 5;
  if (sinChofer(r)) return 0;
  if (datosFaltantes(r).etiquetas.length) return 1;
  return r.estado === "IN_SOSPESO" ? 2 : 3;
};
const porPendiente = (a, b) => rangoPendiente(a) - rangoPendiente(b) || new Date(a.eta ?? 0) - new Date(b.eta ?? 0);

// Boton de papelera de una fila: pide confirmacion antes de eliminar el servicio (no se puede deshacer).
const BotonEliminar = ({ record, onDeleted }) => {
  const [confirmando, setConfirmando] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState("");
  const eliminar = async () => {
    setEliminando(true);
    setError("");
    try {
      await deleteRecordRequest(record.id);
      setConfirmando(false);
      onDeleted();
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setEliminando(false);
    }
  };
  return (
    <>
      <button
        type="button"
        aria-label="Eliminar servicio"
        title="Eliminar servicio"
        onClick={() => {
          setError("");
          setConfirmando(true);
        }}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line/25 text-ink-300 transition hover:border-danger-500/50 hover:bg-danger-500/15 hover:text-danger-500"
      >
        <TrashIcon className="h-4 w-4" />
      </button>
      <ConfirmModal
        open={confirmando}
        title="Eliminar servicio"
        description={`Esta accion no se puede deshacer. Se va a eliminar el servicio ${record.shipment || record.codigo}${record.destinazione ? ` - ${record.destinazione}` : ""}.`}
        confirmLabel="Eliminar"
        error={error}
        loading={eliminando}
        onConfirm={eliminar}
        onCancel={() => setConfirmando(false)}
      />
    </>
  );
};

// Fila de un servicio. Abre el detalle como overlay.
const RecordRow = ({ record }) => {
  // Al tocar la consegna, la pantalla se divide: la lista se recoge y a la derecha se abre el panel de asignacion.
  const { id: seleccionId, alternar: alternarSel } = useContext(SeleccionContext);
  const abierta = seleccionId === record.id;
  const compacto = seleccionId != null;
  const location = useLocation();
  const soloLectura = useContext(SoloLecturaContext);
  const refrescar = useContext(RefrescarContext);
  const area = AREAS_BY_KEY[classifyRecord(record)];
  const retiro = record.salida?.direccion || salidaPorDefectoLabel(record.spedizzione, record.extrasPiazzaZona);
  const terminado = TERMINADOS_STATUSES.includes(record.estado);
  const vencido = !terminado && record.eta && new Date(record.eta) < new Date();
  const etaOtroDia = record.eta && record.fechaServicio && diaRoma(record.eta) !== diaRoma(record.fechaServicio);
  const faltan = datosFaltantes(record);
  const alternar = (e) => {
    // Los controles de la fila (elegir chofer, ver bollas...) no abren ni cierran el panel.
    if (e.target.closest("button, a, select, input, textarea, [role='listbox'], [role='option']")) return;
    alternarSel(record.id);
  };
  return (
    <div className="border-b border-line/10">
    <div
      role="button"
      tabIndex={0}
      aria-expanded={abierta}
      onClick={alternar}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          alternarSel(record.id);
        }
      }}
      className={`${compacto ? ROW_GRID_COMPACTA : ROW_GRID} cursor-pointer text-[12px] text-ink-200 transition-colors ${
        abierta ? "bg-accent-500/10 shadow-[inset_3px_0_0_0] shadow-accent-500" : ""
      } ${
        hasFaltantes(record) ? "border-l-4 border-l-danger-500 bg-danger-500/[0.06] hover:bg-danger-500/[0.12]" : "hover:bg-line/[0.05]"
      }`}
    >
      <span className={CELDA}>
        <span className="flex min-w-0 items-center gap-2">
          <AreaBadge areaKey={area.key} size={26} />
          <span className="truncate text-[12px] font-semibold text-ink-50">{area.label}</span>
        </span>
        {/* Llego por una app conectada (App Piazza). */}
        {record.origenApp && <span className="mt-0.5 max-w-full self-start truncate rounded-full bg-accent-500/15 px-2 py-px text-[10px] font-medium text-accent-300">Da {record.origenApp}</span>}
      </span>
      {compacto && (
        <span className={CELDA}>
          {faltan.cliente ? <FaltaDato>Falta cliente</FaltaDato> : <span className="truncate text-[12px] text-ink-100" title={record.client?.nombre}>{record.client?.nombre ?? "—"}</span>}
        </span>
      )}
      {!compacto && (
      <span className={CELDA}>
        {faltan.codigo ? (
          <FaltaDato>{faltan.codigo}</FaltaDato>
        ) : (
          <span className="truncate text-[13px] font-semibold text-ink-50" title={record.shipment || record.codigo}>
            {record.shipment || record.codigo}
          </span>
        )}
        {record.orderNumero && <span className="truncate text-[11px] text-ink-400">Order {record.orderNumero}</span>}
        {record.aplicativo && <span className="truncate text-[11px] text-ink-400">{APLICATIVO_LABELS[record.aplicativo]}</span>}
        {faltan.aplicativo && <FaltaDato>Falta aplicativo</FaltaDato>}
      </span>
      )}
      {!compacto && (
        <span className={CELDA}>
          <span className="line-clamp-2 text-ink-100" title={retiro}>
            {retiro}
          </span>
        </span>
      )}
      <span className={CELDA}>
        {faltan.destino ? (
          <FaltaDato>Falta destino</FaltaDato>
        ) : (
          <span className="truncate text-[13px] text-ink-50" title={record.destinazione}>
            {record.destinazione}
          </span>
        )}
        {!compacto && (
          <span className="truncate text-[11px] text-ink-400">
            {record.kilometros ? `${fmtKm(record.kilometros)} km` : ""}
          </span>
        )}
        {((!compacto && faltan.km) || faltan.descripcion) && (
          <span className="mt-0.5 flex flex-wrap gap-1">
            {!compacto && faltan.km && <FaltaDato>Falta km</FaltaDato>}
            {faltan.descripcion && <FaltaDato>Falta descripción</FaltaDato>}
          </span>
        )}
        <FaltantesChips faltantes={record.faltantes} className="mt-0.5" />
        <ViajeChip compactado={record.compactado} className="mt-0.5" />
        <DesvioChip recorridoEstado={record.recorridoEstado} className="mt-0.5" />
      </span>
      {!compacto && (
        <span className={CELDA}>
          {faltan.cliente ? <FaltaDato>Falta cliente</FaltaDato> : <span className="truncate text-[12px] text-ink-100" title={record.client?.nombre}>{record.client?.nombre ?? "—"}</span>}
        </span>
      )}
      <span className={`${CELDA} items-start gap-1 ${vencido ? "bg-danger-500/10" : ""}`} title={formatDate(record.eta)}>
        {faltan.eta ? (
          <FaltaDato>Falta ETA</FaltaDato>
        ) : (
          <span className={`text-[13px] font-semibold ${vencido ? "text-danger-500" : "text-ink-50"}`}>
            {record.eta ? `${etaOtroDia ? `${diaRoma(record.eta)} ` : ""}${horaRoma(record.eta)}` : "—"}
          </span>
        )}
        <StatusBadge status={record.estado} className="px-2 py-0.5 text-[11px]" />
        {record.cierreSolicitado && <span className="rounded-full bg-warning-500/20 px-2 py-px text-[10px] font-semibold text-warning-500">Pedido: {record.cierreSolicitado.tipo === "ANULADO" ? "anular" : "reprogramar"}</span>}
        {/* "Vencido hace X" no tiene sentido para un servicio ya terminado. */}
        {!terminado && record.eta && <span className={`truncate text-[11px] ${vencido ? "text-danger-500" : "text-ink-400"}`}>{formatTimeRemaining(record.eta)}</span>}
      </span>
      {/* Con el panel abierto se ven solo km y chofer; vehiculo y bolla quedan para la lista completa. */}
      {compacto && (
        <>
          <span className={CELDA}>
            {faltan.km ? <FaltaDato>Falta km</FaltaDato> : <span className="truncate text-[12px] text-ink-100">{record.kilometros ? fmtKm(record.kilometros) : "—"}</span>}
          </span>
          <span className={CELDA}>
            <CeldaChofer record={record} editable={!soloLectura} onSaved={refrescar} />
          </span>
        </>
      )}
      {!compacto && (
        <>
          <span className={CELDA}>
            <CeldaMatricula record={record} />
          </span>
          <span className={CELDA}>
            <CeldaChofer record={record} editable={!soloLectura} onSaved={refrescar} />
          </span>
          <span className={`${CELDA} items-center`}>
            <CeldaBollas record={record} />
          </span>
        </>
      )}
    </div>
    </div>
  );
};

// En el celular, tarjetas (sin deslizar a los lados); en pantallas mas anchas, la tabla.
const ListaServicios = ({ records, onElegirChofer }) => {
  const esCelular = useEsCelular();
  const { id: seleccionId } = useContext(SeleccionContext);
  const soloLectura = useContext(SoloLecturaContext);
  if (esCelular) {
    return (
      <div className="flex flex-col gap-2.5 p-2">
        {records.map((record) => (
          <TarjetaServicio key={record.id} record={record} soloLectura={soloLectura} onElegirChofer={onElegirChofer} bollas={<CeldaBollas record={record} />} />
        ))}
      </div>
    );
  }
  const compacto = seleccionId != null;
  return (
    <div className="overflow-x-auto">
      <CompactRowHeader compacto={compacto} />
      <div className={`flex flex-col ${compacto ? "min-w-0" : "min-w-[850px]"}`}>
        {records.map((record) => (
          <RecordRow key={record.id} record={record} />
        ))}
      </div>
    </div>
  );
};

const now = new Date();
const CURRENT_VIEW_DATE = { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };

// Boton "Nuevo servicio" dividido: el principal abre el cuadro para pegar el texto del servicio (se llena solo); la flecha
// permite crearlo a mano en cualquiera de las areas permitidas.
const NewServiceMenu = ({ areas }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (e.type === "keydown" ? e.key === "Escape" : !containerRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  // state: backgroundLocation - el formulario se abre como panel sobre esta misma lista.
  const goTo = (area) => {
    setOpen(false);
    navigate(area.newPath, { state: { backgroundLocation: location, ...area.newState } });
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex">
        <button
          type="button"
          onClick={() => navigate("/records/desde-texto", { state: { backgroundLocation: location } })}
          className="inline-flex items-center gap-2 rounded-l-full bg-brand py-2.5 pl-5 pr-4 text-[14px] font-semibold text-brand-foreground transition-colors hover:bg-brand-light focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/40"
        >
          <PlusIcon className="h-4 w-4" />
          Nuevo servicio
        </button>
        <button
          type="button"
          aria-label="Crear a mano en un area"
          title="Crear a mano"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center rounded-r-full border-l border-brand-foreground/25 bg-brand px-3 text-brand-foreground transition-colors hover:bg-brand-light focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/40"
        >
          <ChevronDownIcon className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>

      {open && (
        <ul className="glass-surface absolute right-0 top-full z-30 mt-2 w-64 rounded-2xl bg-popover p-1.5 shadow-xl">
          <li className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-ink-400">
            Crear a mano en
          </li>
          {areas.map((area) => (
            <li key={area.key}>
              <button
                type="button"
                onClick={() => goTo(area)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] text-ink-100 transition-colors hover:bg-line/10"
              >
                <AreaBadge areaKey={area.key} size={26} />
                {area.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// section: solo una pista de las rutas viejas (/records/extras-piazza, ...) para abrir en el
// area que corresponde; el area activa vive en ?area= (ver recordAreas.js).
const SECTION_TO_AREA_HINT = {
  "extras-piazza": "piazza-milano",
  "dhl-ab-service": "dhl-milano",
  "extras-stefania": "otros",
};

const LIST_STATE_KEY = "records-list-state";
const savedListState = () => {
  const empty = { searchQuery: "", filters: EMPTY_RECORD_FILTERS, showUnpaidOnly: false };
  try {
    const saved = JSON.parse(sessionStorage.getItem(LIST_STATE_KEY) ?? "null");
    if (!saved) return empty;
    return {
      searchQuery: typeof saved.searchQuery === "string" ? saved.searchQuery : "",
      filters: { ...EMPTY_RECORD_FILTERS, ...(saved.filters ?? {}) },
      showUnpaidOnly: saved.showUnpaidOnly === true,
    };
  } catch {
    return empty;
  }
};

export const RecordsListPage = ({ section: sectionHint }) => {
  const location = useLocation();
  const { version, refresh: refreshRecords } = useDataRefresh("records");
  const t = useT();
  const esCelular = useEsCelular();
  // Celular: servicio al que se le esta eligiendo chofer, y ver solo los que no tienen.
  const [eligiendo, setEligiendo] = useState(null);
  const [soloSinChofer, setSoloSinChofer] = useState(false);
  // Servicio al que se le esta asignando chofer y vehiculo (lo pide el texto "Asignar" de una fila).
  const [asignando, setAsignando] = useState(null);
  useEffect(() => {
    const onAsignar = (e) => setAsignando(e.detail);
    window.addEventListener(ASIGNAR_EVENT, onAsignar);
    return () => window.removeEventListener(ASIGNAR_EVENT, onAsignar);
  }, []);
  const { user } = useAuth();
  // Recursos Humanos con el interruptor del Owner ve esta pantalla como la oficina pero solo para leer y sin importes (el servidor tampoco le manda importes).
  const soloLectura = user?.cargo === "RRHH" && Boolean(user?.rrhhVeServicios);
  const isPrivileged = user?.cargo === "OWNER" || user?.cargo === "ADMIN" || soloLectura;
  // Un Responsable solo ve las areas que el Admin le marco; las demas ni siquiera se le ofrecen (el
  // servidor tampoco le manda esos registros). null = todas.
  const allowedKeys = userAreaKeys(user);
  const availableAreas = RECORD_AREAS.filter((a) => !allowedKeys || allowedKeys.includes(a.key));

  const [searchParams, setSearchParams] = useSearchParams();
  const requestedArea = searchParams.get("area") ?? SECTION_TO_AREA_HINT[sectionHint] ?? AREA_ALL;
  const areaKey =
    requestedArea === AREA_ALL || availableAreas.some((a) => a.key === requestedArea) ? requestedArea : AREA_ALL;
  const selectArea = (key) => {
    const next = new URLSearchParams(searchParams);
    next.set("area", key);
    setSearchParams(next, { replace: true });
  };
  // Boton de estado de la cabecera ("" = todos): se combina con el area.
  const [estadoSel, setEstadoSel] = useState("");
  const matchesArea = (r) => (areaKey === AREA_ALL || classifyRecord(r) === areaKey) && (!estadoSel || r.estado === estadoSel);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("en_proceso");

  const [showExportModal, setShowExportModal] = useState(false);
  const [showCompactar, setShowCompactar] = useState(false);
  const [imprimir, setImprimir] = useState(null);

  // --- Vista OWNER/ADMIN: navega mes a mes, trae solo un resumen liviano del mes
  // y recien pide los registros completos del dia cuando se despliega ese dia. ---
  const [viewDate, setViewDate] = useState(CURRENT_VIEW_DATE);
  const [summary, setSummary] = useState(null);
  const summaryMonthRef = useRef(null);
  const [openDays, setOpenDays] = useState(() => new Set());
  const [dayRecords, setDayRecords] = useState(() => new Map());
  const [loadingDays, setLoadingDays] = useState(() => new Set());
  const [dayErrors, setDayErrors] = useState(() => new Map());

  // --- Vista CHOFER: lista plana simple, trae todo de una (siempre es poco, son
  // solo sus propios servicios). ---
  const [records, setRecords] = useState(null);


  // Buscador (codigo/cliente/chofer/destino): reemplaza el acordeon de la izquierda
  // mientras hay una busqueda activa. null = sin busqueda, [] = sin resultados.
  // Precarga con ?q= (buscador de la barra superior del AppShell).
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("q") ?? savedListState().searchQuery);
  const [searchResults, setSearchResults] = useState(null);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searching, setSearching] = useState(false);
  // Filtros (chofer, vehiculo, cliente, estado, tipo, fechas): se combinan con el texto y buscan en todo el historico.
  const [filters, setFilters] = useState(() => savedListState().filters);
  const activeFilters = countActiveFilters(filters);

  // Filtro "Solo sin cobrar": igual que el buscador, reemplaza el acordeon mientras
  // esta activo, pero acotado al mes que se esta navegando (no todo el historico,
  // que puede ser miles de registros). Pide el mes completo con detalle economico
  // (listRecordsByMonthRequest) porque el resumen liviano del acordeon no trae
  // pagoRecibido.
  const [showUnpaidOnly, setShowUnpaidOnly] = useState(() => savedListState().showUnpaidOnly);
  const [unpaidRecords, setUnpaidRecords] = useState(null);

  // Busqueda, filtros y "Solo sin cobrar" se recuerdan al recargar la pagina (solo mientras la pestana siga abierta).
  useEffect(() => {
    if (!isPrivileged) return;
    try {
      sessionStorage.setItem(LIST_STATE_KEY, JSON.stringify({ searchQuery, filters, showUnpaidOnly }));
    } catch {
      /* sin almacenamiento: simplemente no se recuerda */
    }
  }, [isPrivileged, searchQuery, filters, showUnpaidOnly]);

  // Fuerza un re-render cada minuto para que "tiempo restante antes de vencer" no quede desactualizado.
  const [, setTick] = useState(0);
  useEffect(() => {
    const intervalId = setInterval(() => setTick((t) => t + 1), 60000);
    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (isPrivileged) return;
    let cancelled = false;

    listRecordsRequest()
      .then((data) => {
        if (!cancelled) setRecords(data);
      })
      .catch((err) => {
        if (!cancelled) setError(parseApiError(err).message);
      });

    return () => {
      cancelled = true;
    };
  }, [isPrivileged, version]);

  // Debounce: espera a que se deje de tipear antes de pegarle al backend. Sin texto (menos de 2
  // caracteres) y sin filtros limpia los resultados en vez de buscar (ver SEARCH_MIN_LENGTH del backend).
  useEffect(() => {
    if (!isPrivileged) return;
    const query = searchQuery.trim();
    if (query.length < 2 && activeFilters === 0) {
      setSearchResults(null);
      setSearchTotal(0);
      setSearching(false);
      return;
    }

    setSearching(true);
    let cancelled = false;
    const timeoutId = setTimeout(() => {
      // Si las fechas quedaron al reves se invierten (desde siempre es la mas antigua).
      const [from, to] = filters.from && filters.to && filters.from > filters.to ? [filters.to, filters.from] : [filters.from, filters.to];
      searchRecordsFilteredRequest({
        ...(query.length >= 2 ? { q: query } : {}),
        ...(filters.driverId ? { driverId: filters.driverId } : {}),
        ...(filters.vehicleId ? { vehicleId: filters.vehicleId } : {}),
        ...(filters.clientId ? { clientId: filters.clientId } : {}),
        ...(filters.estado ? { estado: filters.estado } : {}),
        ...(filters.spedizzione ? { spedizzione: filters.spedizzione } : {}),
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
        ...(filters.montoMin ? { montoMin: filters.montoMin } : {}),
        ...(filters.montoMax ? { montoMax: filters.montoMax } : {}),
      })
        .then((data) => {
          if (!cancelled) {
            setSearchResults(data.records);
            setSearchTotal(data.total);
          }
        })
        .catch((err) => {
          if (!cancelled) setError(parseApiError(err).message);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [isPrivileged, searchQuery, filters, activeFilters, version]);

  useEffect(() => {
    if (!isPrivileged) return;
    let cancelled = false;
    // Solo al cambiar de mes se vacia (spinner); al refrescar por un cambio se conserva lo que hay hasta que llegue lo nuevo.
    const summaryMonthKey = `${viewDate.year}-${viewDate.month}`;
    if (summaryMonthRef.current !== summaryMonthKey) {
      setSummary(null);
      summaryMonthRef.current = summaryMonthKey;
    }

    listRecordsSummaryByMonthRequest(viewDate.year, viewDate.month)
      .then((data) => {
        if (!cancelled) setSummary(data);
      })
      .catch((err) => {
        if (!cancelled) setError(parseApiError(err).message);
      });

    return () => {
      cancelled = true;
    };
  }, [isPrivileged, viewDate.year, viewDate.month, version]);

  useEffect(() => {
    if (!isPrivileged || !showUnpaidOnly) {
      setUnpaidRecords(null);
      return;
    }
    let cancelled = false;
    setUnpaidRecords(null);

    listRecordsByMonthRequest(viewDate.year, viewDate.month)
      .then((data) => {
        if (!cancelled) setUnpaidRecords(data);
      })
      .catch((err) => {
        if (!cancelled) setError(parseApiError(err).message);
      });

    return () => {
      cancelled = true;
    };
  }, [isPrivileged, showUnpaidOnly, viewDate.year, viewDate.month, version]);

  const fetchDay = (day) => {
    setLoadingDays((prev) => new Set(prev).add(day.key));
    const d = new Date(day.date);
    listRecordsByDayRequest(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
      .then((data) => {
        setDayRecords((prev) => new Map(prev).set(day.key, data));
      })
      .catch((err) => {
        setDayErrors((prev) => new Map(prev).set(day.key, parseApiError(err).message));
      })
      .finally(() => {
        setLoadingDays((prev) => {
          const next = new Set(prev);
          next.delete(day.key);
          return next;
        });
      });
  };

  // Vuelve a pedir un dia ya desplegado sin mostrar el spinner ni vaciarlo: el cambio aparece en el mismo lugar.
  const refetchDaySilently = (key) => {
    const [year, month, day] = key.split("-").map(Number);
    listRecordsByDayRequest(year, month, day)
      .then((data) => setDayRecords((prev) => new Map(prev).set(key, data)))
      .catch(() => {});
  };

  const toggleDay = (day) => {
    setOpenDays((prev) => {
      const next = new Set(prev);
      if (next.has(day.key)) next.delete(day.key);
      else next.add(day.key);
      return next;
    });
    if (!dayRecords.has(day.key) && !loadingDays.has(day.key)) fetchDay(day);
  };

  // Servicios sin chofer de cualquier fecha: sus dias se abren solos para que queden a la vista, arriba de cada tabla.
  const [porAsignar, setPorAsignar] = useState([]);
  const cargarPorAsignar = () => {
    if (!isPrivileged || soloLectura) return;
    listSinAsignarRequest()
      .then((lista) => setPorAsignar(lista.filter((r) => sinChofer(r) && !TERMINADOS_STATUSES.includes(r.estado))))
      .catch(() => {});
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(cargarPorAsignar, [isPrivileged, soloLectura, version]);

  // Se creo/edito/borro un registro en otra pantalla (ver DataRefreshContext) - los
  // dias ya desplegados quedaron con el cache viejo (fetchDay solo pide un dia la
  // primera vez que se abre, ver toggleDay), asi que se vuelven a pedir. Se ignora el
  // primer render (version arranca en 0, no hay nada que refrescar todavia).
  const isFirstVersionRender = useRef(true);
  useEffect(() => {
    if (isFirstVersionRender.current) {
      isFirstVersionRender.current = false;
      return;
    }
    // Los dias abiertos se vuelven a pedir sin vaciarlos (sin parpadeo); los cerrados se piden de nuevo cuando se abran.
    setDayRecords((prev) => new Map([...prev].filter(([key]) => openDays.has(key))));
    setDayErrors(new Map());
    openDays.forEach(refetchDaySilently);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  // Se creo, edito o borro un servicio en cualquier lado (otra persona, el bot de Telegram...): el servidor dice que dias cambiaron y solo esos
  // dias (si estan desplegados) se vuelven a pedir, mas y el resumen del mes. Sin saber cuales (dias = null), todos los
  // desplegados. Nada se vacia ni se recarga entero.
  useRecordChanges((dias) => {
    if (!isPrivileged) {
      listRecordsRequest()
        .then(setRecords)
        .catch(() => {});
      return;
    }
    cargarPorAsignar();
    listRecordsSummaryByMonthRequest(viewDate.year, viewDate.month)
      .then(setSummary)
      .catch(() => {});
    if (showUnpaidOnly) {
      listRecordsByMonthRequest(viewDate.year, viewDate.month)
        .then(setUnpaidRecords)
        .catch(() => {});
    }
    [...openDays].filter((key) => dias === null || dias.includes(key)).forEach(refetchDaySilently);
  });

  const visibleRecords = records?.filter((r) => TAB_STATUSES[tab].includes(r.estado) && matchesArea(r));

  // Servicios y km por area del mes (OWNER/ADMIN: del resumen liviano; chofer: de su lista).
  const areaStats = useMemo(() => {
    const stats = Object.fromEntries(RECORD_AREAS.map((a) => [a.key, { count: 0, km: 0 }]));
    (isPrivileged ? summary : records)?.forEach((r) => {
      const entry = stats[classifyRecord(r)];
      entry.count += 1;
      entry.km += kmRecorrido(r);
    });
    return stats;
  }, [isPrivileged, summary, records]);
  // Servicios del mes por estado (del area elegida), para los botones de estado.
  const estadoCounts = useMemo(() => {
    const counts = {};
    (isPrivileged ? summary : records)?.forEach((r) => {
      if (areaKey === AREA_ALL || classifyRecord(r) === areaKey) counts[r.estado] = (counts[r.estado] ?? 0) + 1;
    });
    return counts;
  }, [isPrivileged, summary, records, areaKey]);
  const totalCount = availableAreas.reduce((n, a) => n + areaStats[a.key].count, 0);

  // Fechas elegidas en el calendario: solo se muestran esos dias (todos desplegados).
  const [rango, setRango] = useState(null);
  // Vista inicial (sin fechas del calendario ni boton de estado): solo tres dias: el proximo con entregas futuras, hoy y ayer.
  // El resto se ve al elegir fechas en el calendario, un estado, o al buscar.
  const vistaInicial = !rango && !estadoSel;
  const hoyKey = dayKey(new Date());
  const ayerKey = dayKey(new Date(Date.now() - 86400000));
  const proximoKey = summary?.map((r) => dayKey(r.fechaServicio)).filter((k) => k > hoyKey).sort()[0] ?? null;
  const matchesVista = (r) => {
    if (!matchesArea(r)) return false;
    if (!vistaInicial) return true;
    const k = dayKey(r.fechaServicio);
    return k === hoyKey || k === ayerKey || k === proximoKey;
  };
  const summaryDays = summary
    ? groupSummaryByDay(summary.filter(matchesVista)).filter((d) => !rango || (d.key >= rango.desde && d.key <= rango.hasta))
    : null;
  // Con filtros activos manda "Resultados de busqueda": ahi tambien rige "Solo sin cobrar" (sin DHL ni AB Service).
  const searchShown = searchResults?.filter(
    (r) => matchesArea(r) && (!showUnpaidOnly || (!AREAS_PAGO_AUTOMATICO.has(classifyRecord(r)) && r.pagoRecibido == null))
  );
  const unpaidVisibleRecords = unpaidRecords
    ?.filter((r) => matchesArea(r) && !AREAS_PAGO_AUTOMATICO.has(classifyRecord(r)) && r.pagoRecibido == null)
    .sort((a, b) => new Date(a.fechaServicio) - new Date(b.fechaServicio));

  // Al abrir un mes se despliega solo el dia mas reciente (un unico pedido) para no mostrar
  // una pantalla vacia; el resto se sigue cargando solo cuando se despliega.
  const autoOpenedRef = useRef(null);
  useEffect(() => {
    if (!isPrivileged || !summary) return;
    const monthKey = `${viewDate.year}-${viewDate.month}`;
    if (autoOpenedRef.current === monthKey) return;
    const newest = groupSummaryByDay(summary.filter(matchesVista))[0];
    if (!newest) return;
    autoOpenedRef.current = monthKey;
    setOpenDays((prev) => new Set(prev).add(newest.key));
    if (!dayRecords.has(newest.key) && !loadingDays.has(newest.key)) fetchDay(newest);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary]);

  // Oggi / calendario: abre el dia pedido en cuanto el resumen del mes lo trae.
  const [irADia, setIrADia] = useState(null);
  useEffect(() => {
    if (!irADia || !isPrivileged || !summary) return;
    const dia = groupSummaryByDay(summary).find((d) => d.key === irADia);
    if (!dia) return;
    setIrADia(null);
    setOpenDays((prev) => new Set(prev).add(dia.key));
    if (!dayRecords.has(dia.key) && !loadingDays.has(dia.key)) fetchDay(dia);
    setTimeout(() => document.getElementById(`dia-${dia.key}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary, irADia]);
  const irAHoy = () => {
    const hoy = new Date();
    setRango(null);
    setViewDate({ year: hoy.getUTCFullYear(), month: hoy.getUTCMonth() + 1 });
    setIrADia(dayKey(hoy));
  };
  const elegirFechas = (nuevo) => {
    setRango(nuevo);
    if (nuevo) setViewDate({ year: Number(nuevo.desde.slice(0, 4)), month: Number(nuevo.desde.slice(5, 7)) });
  };
  // Con fechas elegidas, sus dias se abren solos en cuanto el resumen los trae.
  useEffect(() => {
    if (!rango || !isPrivileged || !summary) return;
    const dias = groupSummaryByDay(summary.filter(matchesArea)).filter((d) => d.key >= rango.desde && d.key <= rango.hasta);
    setOpenDays((prev) => new Set([...prev, ...dias.map((d) => d.key)]));
    dias.filter((d) => !dayRecords.has(d.key) && !loadingDays.has(d.key)).forEach(fetchDay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary, rango, areaKey]);
  const tabs = [{ key: AREA_ALL, label: "General" }, ...availableAreas];
  const areaSelect = (
    <select
                aria-label="Tipo de servicio"
                value={areaKey}
                onChange={(e) => selectArea(e.target.value)}
                className="h-8 max-w-[116px] truncate rounded-full border border-line/25 bg-transparent px-2 text-[12px] font-semibold text-ink-50 outline-none transition hover:bg-line/10 [&>option]:bg-slate-900"
              >
                {tabs.map((t) => {
                  const count = t.key === AREA_ALL ? totalCount : areaStats[t.key].count;
                  return (
                    <option key={t.key} value={t.key}>
                      {t.label}{summary === null ? "" : ` (${count})`}
                    </option>
                  );
                })}
              </select>
  );

  const sinChoferPorDia = new Map();
  for (const r of porAsignar.filter(matchesArea)) sinChoferPorDia.set(dayKey(r.fechaServicio), (sinChoferPorDia.get(dayKey(r.fechaServicio)) ?? 0) + 1);
  // Cada dia se abre solo una vez: si se cierra a mano, queda cerrado.
  const abiertosPorChoferRef = useRef(new Set());
  useEffect(() => {
    if (!isPrivileged || !summary) return;
    const dias = groupSummaryByDay(summary.filter(matchesArea)).filter((d) => sinChoferPorDia.has(d.key) && !abiertosPorChoferRef.current.has(d.key));
    if (!dias.length) return;
    dias.forEach((d) => abiertosPorChoferRef.current.add(d.key));
    setOpenDays((prev) => new Set([...prev, ...dias.map((d) => d.key)]));
    dias.filter((d) => !dayRecords.has(d.key) && !loadingDays.has(d.key)).forEach(fetchDay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary, porAsignar, areaKey]);

  const totalSinChofer = (summaryDays ?? []).reduce((n, d) => n + (sinChoferPorDia.get(d.key) ?? 0), 0);
  // Al asignar el ultimo, el filtro se apaga solo.
  // Los botones "Sin chofer / Todos" del movil se ocultaron: la lista siempre muestra todo.
  const filtrandoSinChofer = false;

  const monthText = new Date(Date.UTC(viewDate.year, viewDate.month - 1, 1)).toLocaleDateString("es-ES", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const monthName = monthText.charAt(0).toUpperCase() + monthText.slice(1);

  // Pantalla dividida: la consegna elegida abre su panel de asignacion a la derecha (solo en pantallas anchas).
  const [seleccionId, setSeleccionId] = useState(null);
  const alternarSeleccion = useCallback((id) => setSeleccionId((actual) => (actual === id ? null : id)), []);
  const seleccionValue = useMemo(() => ({ id: seleccionId, alternar: alternarSeleccion }), [seleccionId, alternarSeleccion]);
  const seleccionada = useMemo(() => {
    if (seleccionId == null) return null;
    for (const lista of [searchResults ?? [], records ?? [], ...dayRecords.values()]) {
      const r = lista.find((x) => x.id === seleccionId);
      if (r) return r;
    }
    return null;
  }, [seleccionId, searchResults, records, dayRecords]);
  const panelAbierto = isPrivileged && !esCelular && seleccionada != null;
  // El servicio que estaba abierto a pantalla completa y ahora va en el panel (ver RecordDetailPage).
  useEffect(() => {
    if (location.state?.abrirServicio) setSeleccionId(location.state.abrirServicio);
  }, [location.state]);

  return (
    <SoloLecturaContext.Provider value={soloLectura}>
    <RefrescarContext.Provider value={refreshRecords}>
    <SeleccionContext.Provider value={panelAbierto || seleccionId == null ? seleccionValue : { id: null, alternar: alternarSeleccion }}>
    <div className="flex flex-col gap-6 transition-[padding] duration-200" style={panelAbierto ? { paddingRight: `calc(${ANCHO_PANEL_DETALLE} - 0.5rem)` } : undefined}>
      {/* Con el panel abierto la barra de botones sigue ocupando todo el ancho (el panel empieza debajo): no se parte ni se corta. */}
      <div className="flex flex-col gap-4" style={panelAbierto ? { marginRight: `calc(-1 * (${ANCHO_PANEL_DETALLE} - 0.5rem))` } : undefined}>
        {/* La oficina ve el titulo en el encabezado de la lista; el chofer, aqui. */}
        {!isPrivileged && (
          <div>
            <h1 className="text-[28px] font-semibold tracking-tight text-ink-50">Registros de Servicios</h1>
            <p className="mt-1 max-w-2xl text-[14px] text-ink-300">Viajes asignados, ordenados por fecha.</p>
          </div>
        )}
        {/* Todo en una sola linea (en pantallas chicas se desplaza hacia el costado). */}
        <div className="flex flex-wrap items-center gap-2 sm:-mx-1 sm:flex-nowrap sm:overflow-x-auto sm:px-1 sm:pb-1 [&>*]:shrink-0">
          {isPrivileged ? (
            <>
              <TextField
                id="records-search"
                icon={SearchIcon}
                type="search"
                placeholder="Buscar servicio"
                aria-label="Buscar servicio"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-64"
              />
              <RecordFilters parte="boton" open={filtrosAbiertos} onOpenChange={setFiltrosAbiertos} filters={filters} onChange={setFilters} />
              <button type="button" onClick={irAHoy} className="rounded-full border border-line/25 px-4 py-2 text-[13px] font-semibold text-ink-50 transition hover:bg-line/10">
                Oggi
              </button>
              <CalendarioRango value={rango} onChange={elegirFechas} mesInicial={viewDate} />
              <div className="hidden sm:block">{areaSelect}</div>
              {!soloLectura && <SolicitudesButton />}
              {asignando && (
                <AsignarModal
                  record={asignando}
                  onClose={() => setAsignando(null)}
                  onSaved={() => {
                    setAsignando(null);
                    refreshRecords();
                  }}
                />
              )}
              {!soloLectura && (
                <>
                  <button type="button" onClick={() => setShowExportModal(true)} className="inline-flex h-[38px] items-center gap-1.5 rounded-full border border-line/25 px-4 text-[13px] font-semibold text-ink-50 transition hover:bg-line/10">
                    <DownloadIcon className="h-4 w-4" />
                    Exportar
                  </button>
                  <NewServiceMenu areas={availableAreas} />
                </>
              )}
            </>
          ) : (
            // En proceso/Terminados solo tiene sentido para el chofer: no tiene el panel de
            // Pendientes ni navegacion mes a mes, asi que es su unica forma de acotar la lista.
            <>
              {areaSelect}
              <SegmentedControl options={TAB_OPTIONS} value={tab} onChange={setTab} />
            </>
          )}
        </div>
      </div>

      {/* Servicios que faltan por asignar (de cualquier fecha): siempre arriba, solo para la oficina. */}

      {isPrivileged && (
        (filtrosAbiertos || activeFilters > 0) && <div className="-mt-3">
          <RecordFilters
            parte="panel"
            open={filtrosAbiertos}
            onOpenChange={setFiltrosAbiertos}
            filters={filters}
            onChange={setFilters}
            total={searchResults !== null ? searchTotal : null}
            sinImportes={soloLectura}
            extra={
              !soloLectura && (
                <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-200">
                  <input
                    type="checkbox"
                    checked={showUnpaidOnly}
                    onChange={(e) => setShowUnpaidOnly(e.target.checked)}
                    className="h-4 w-4 rounded border-line/20 bg-transparent accent-accent-500"
                  />
                  Solo sin cobrar
                </label>
              )
            }
          />
        </div>
      )}

      <Alert>{error}</Alert>

      {!isPrivileged && records === null && !error && <PageLoader />}

      {!isPrivileged && visibleRecords?.length === 0 && (
        <GlassCard className="text-center text-[14px] text-ink-300">
          {tab === "en_proceso" ? "No tienes registros en proceso." : "Todavia no tienes registros terminados."}
        </GlassCard>
      )}

      {isPrivileged ? (
        <div>
          <section data-lista-registros className="glass-surface min-w-0 rounded-2xl">
            <header className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
              {searchResults !== null ? (
                <>
                  <h2 className="text-[15px] font-semibold text-ink-50">
                    Resultados de busqueda{searching && " - buscando..."}
                    {!searching && (
                      <span className="ml-2 text-[12px] font-normal text-ink-400">
                        {showUnpaidOnly
                          ? `${searchShown.length} sin cobrar${searchTotal > searchResults.length ? " (entre los 300 mas recientes: afina los filtros)" : ""}`
                          : searchTotal > searchResults.length
                            ? `mostrando los ${searchResults.length} mas recientes de ${searchTotal}: afina los filtros`
                            : `${searchTotal} servicio${searchTotal === 1 ? "" : "s"}`}
                      </span>
                    )}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setFilters(EMPTY_RECORD_FILTERS);
                    }}
                    className="text-[13px] font-medium text-accent-400 hover:text-accent-300"
                  >
                    Volver al mes
                  </button>
                </>
              ) : (
                <>
                  <h2 className="text-[15px] font-semibold text-ink-50">
                    {showUnpaidOnly ? "Sin cobrar" : "Registros"}
                  </h2>
                  {isPrivileged && <div className="ml-auto min-w-0 sm:hidden [&>select]:h-8 [&>select]:max-w-[112px] [&>select]:px-2 [&>select]:text-[12px]">{areaSelect}</div>}
                  {isPrivileged && (
                    <div className={`order-last -mx-1 flex w-full min-w-0 flex-nowrap items-center gap-1 overflow-x-auto px-1 pb-1 sm:gap-1.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 ${panelAbierto ? "sm:order-last sm:w-full sm:flex-nowrap sm:gap-1 [&>button]:!px-2" : "sm:order-none sm:w-auto sm:flex-1"}`} role="group" aria-label="Estado de la consegna">
                      <button
                        type="button"
                        aria-pressed={estadoSel === ""}
                        aria-label="Todos los estados"
                        title="Todos"
                        onClick={() => setEstadoSel("")}
                        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-1.5 sm:px-3 sm:py-1 text-[12px] font-semibold transition ${
                          estadoSel === "" ? "border-accent-500 bg-accent-500 text-slate-950" : "border-line/25 text-ink-100 hover:bg-line/10"
                        }`}
                      >
                        <GridIcon className="h-4 w-4 sm:hidden" />
                        <span className="hidden sm:inline">Todos</span>
                        <span className={`ml-1 text-[11px] font-medium sm:ml-1.5 ${estadoSel === "" ? "text-slate-800" : "text-ink-400"}`}>
                          {Object.values(estadoCounts).reduce((a, b) => a + b, 0)}
                        </span>
                      </button>
                      {ORDEN_BOTONES_ESTADO.map((v) => RECORD_STATUS_OPTIONS.find((x) => x.value === v)).filter(Boolean).map((o) => {
                        const activo = estadoSel === o.value;
                        const n = estadoCounts[o.value] ?? 0;
                        return (
                          <button
                            key={o.value}
                            type="button"
                            aria-pressed={activo}
                            aria-label={o.label}
                            title={o.label}
                            onClick={() => setEstadoSel(activo ? "" : o.value)}
                            className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-1.5 sm:px-3 sm:py-1 text-[12px] font-semibold transition ${
                              activo ? "border-accent-500 bg-accent-500 text-slate-950" : "border-line/25 text-ink-100 hover:bg-line/10"
                            }`}
                          >
                            {(() => {
                              const Icono = ICONO_ESTADO[o.value];
                              return Icono ? <Icono className="h-4 w-4 sm:hidden" /> : null;
                            })()}
                            <span className="hidden sm:inline">{o.label}</span>
                            <span className={`ml-1 text-[11px] font-medium sm:ml-1.5 ${activo ? "text-slate-800" : "text-ink-400"}`}>{n}</span>
                          </button>
                        );
                      })}
                      {!soloLectura && (
                        <button
                          type="button"
                          onClick={() => setShowCompactar(true)}
                          aria-label="Compactar"
                          title="Compactar"
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-line/25 px-2 py-1.5 text-[12px] font-semibold text-ink-100 transition hover:bg-line/10 sm:px-3 sm:py-1"
                        >
                          <RouteIcon className="h-4 w-4" />
                          <span className="hidden sm:inline">Compactar</span>
                        </button>
                      )}
                    </div>
                  )}
                  <span className="hidden text-[12px] text-ink-400 2xl:inline">
                    {AREAS_BY_KEY[areaKey]?.label ?? "Todas las areas"}
                  </span>
                </>
              )}
            </header>

            {searchResults !== null ? (
              <div className="border-t border-line/10 px-2 pb-4 pt-3">
                {searchShown.length === 0 ? (
                  <p className="py-4 text-center text-[14px] text-ink-300">
                    Sin resultados
                    {searchQuery.trim() && ` para "${searchQuery.trim()}"`}
                    {activeFilters > 0 && ` con esos filtros`}
                    {areaKey !== AREA_ALL && ` en ${AREAS_BY_KEY[areaKey].label}`}.
                  </p>
                ) : (
                  <ListaServicios records={searchShown} onElegirChofer={setEligiendo} />
                )}
              </div>
            ) : showUnpaidOnly ? (
              <div className="border-t border-line/10 px-2 pb-4 pt-3">
                {unpaidVisibleRecords === undefined ? (
                  <div className="flex justify-center py-8">
                    <Spinner className="h-5 w-5 border-line/20 border-t-line" />
                  </div>
                ) : unpaidVisibleRecords.length === 0 ? (
                  <p className="py-4 text-center text-[14px] text-ink-300">
                    {AREAS_PAGO_AUTOMATICO.has(areaKey)
                      ? `${AREAS_BY_KEY[areaKey].label} se paga automaticamente: no hay servicios sin cobrar.`
                      : `Ningun servicio sin cobrar este mes en ${AREAS_BY_KEY[areaKey]?.label ?? "ninguna area"}.`}
                  </p>
                ) : (
                  <ListaServicios records={unpaidVisibleRecords} onElegirChofer={setEligiendo} />
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 border-t border-line/10 p-2 md:p-4">
                {summary === null && (
                  <div className="flex justify-center py-8">
                    <Spinner className="h-5 w-5 border-line/20 border-t-line" />
                  </div>
                )}

                {summaryDays?.length === 0 && (
                  <p className="py-6 text-center text-[14px] text-ink-300">
                    {areaKey === AREA_ALL
                      ? "No hay servicios este mes."
                      : `No hay servicios de ${AREAS_BY_KEY[areaKey].label} en ${monthName}.`}
                  </p>
                )}

                {(filtrandoSinChofer ? summaryDays?.filter((d) => sinChoferPorDia.has(d.key)) : summaryDays)?.map((day) => {
                  const dayOpen = openDays.has(day.key);
                  const loaded = dayRecords.get(day.key);
                  const dayVisibleRecords = loaded
                    ?.filter(matchesVista)
                    .sort(porPendiente);

                  return (
                    <div key={day.key} id={`dia-${day.key}`} className="rounded-2xl border border-line/[0.08] bg-line/[0.02]">
                      <DisclosureHeader
                        open={dayOpen}
                        onClick={() => toggleDay(day)}
                        className="px-4 py-3 text-[14px] text-ink-100"
                      >
                        <span className="flex flex-wrap items-center gap-2.5">
                          <span className="font-semibold text-ink-50">{longDayLabel(day.date)}</span>
                          <span className="rounded-full bg-accent-500/15 px-2.5 py-0.5 text-[11px] font-medium text-accent-400">
                            {day.count} servicio{day.count === 1 ? "" : "s"}
                          </span>
                          {sinChoferPorDia.has(day.key) && (
                            <span className="rounded-full bg-danger-500 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                              {sinChoferPorDia.get(day.key)} sin chofer
                            </span>
                          )}
                          {day.faltantes > 0 && (
                            <span className="rounded-full bg-danger-500/15 px-2.5 py-0.5 text-[11px] font-medium text-danger-500">
                              {day.faltantes} con faltantes
                            </span>
                          )}
                        </span>
                      </DisclosureHeader>
                      {isPrivileged && (
                        <div className="flex justify-end px-4 pb-1">
                          <button
                            type="button"
                            onClick={() =>
                              setImprimir({
                                titulo: longDayLabel(day.date),
                                cargar: async () => {
                                  const [y, m, d] = day.key.split("-").map(Number);
                                  return (await listRecordsByDayRequest(y, m, d)).filter(matchesArea).sort((a, b) => new Date(a.eta ?? 0) - new Date(b.eta ?? 0));
                                },
                              })
                            }
                            className="text-[12px] font-medium text-accent-400 hover:text-accent-300"
                          >
                            Imprimir el dia
                          </button>
                        </div>
                      )}

                      {dayOpen && (
                        <div className="border-t border-line/10 pb-2">
                          {loadingDays.has(day.key) && (
                            <div className="flex justify-center py-6">
                              <Spinner className="h-5 w-5 border-line/20 border-t-line" />
                            </div>
                          )}
                          {dayErrors.has(day.key) && <Alert>{dayErrors.get(day.key)}</Alert>}
                          {dayVisibleRecords && (
                            <ListaServicios
                              records={filtrandoSinChofer ? dayVisibleRecords.filter((r) => sinChofer(r) && !TERMINADOS_STATUSES.includes(r.estado)) : dayVisibleRecords}
                              onElegirChofer={setEligiendo}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {visibleRecords?.map((record) => (
            <RecordCard key={record.id} record={record} />
          ))}
        </div>
      )}

      {eligiendo && (
        <HojaChofer
          record={eligiendo}
          onClose={() => setEligiendo(null)}
          onSaved={() => {
            setEligiendo(null);
            cargarPorAsignar();
            refreshRecords();
          }}
        />
      )}
      {isPrivileged && !soloLectura && <ExportRecordsModal open={showExportModal} onClose={() => setShowExportModal(false)} />}
      {imprimir && <ImprimirServicios titulo={imprimir.titulo} cargar={imprimir.cargar} onClose={() => setImprimir(null)} />}
      {isPrivileged && !soloLectura && <CompactarModal open={showCompactar} onClose={() => setShowCompactar(false)} onDone={refreshRecords} />}
      {panelAbierto && <PanelDetalleServicio id={seleccionada.id} onClose={() => { setSeleccionId(null); refreshRecords(); }} />}
    </div>
    </SeleccionContext.Provider>
    </RefrescarContext.Provider>
    </SoloLecturaContext.Provider>
  );
};
