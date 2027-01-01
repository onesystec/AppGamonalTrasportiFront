import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { MesSelector } from "../../components/chofer/MesSelector";
import { EstiloManejoModal } from "../../components/chofer/EstiloManejoModal";
import { RendimientoCard } from "../../components/chofer/RendimientoCard";
import { RendimientoModal } from "../../components/chofer/RendimientoModal";
import { ResumenServiciosCard } from "../../components/chofer/ResumenServiciosCard";
import { ServiciosDeHoy } from "../../components/chofer/ServiciosDeHoy";
import { PaquetesEntrantes } from "../../components/chofer/PaquetesEntrantes";
import { ServiciosPendientesModal } from "../../components/chofer/ServiciosPendientesCard";
import { RecepcionPaqueteCard } from "../../components/horas/RecepcionPaqueteCard";
import { Alert } from "../../components/ui/Alert";
import { ClipboardListIcon } from "../../components/ui/icons";
import { SheetModal } from "../../components/ui/SheetModal";
import { GlassCard } from "../../components/ui/GlassCard";
import { PageLoader } from "../../components/ui/PageLoader";
import { useDataRefresh } from "../../context/DataRefreshContext";
import { useOverlayAbierto } from "../../context/OverlayContext";
import { useCerrarServicio } from "../../hooks/useCerrarServicio";
import { parseApiError } from "../../lib/api";
import { computeMyServiceCounts } from "../../lib/dashboardStats";
import { desdeCorte } from "../../lib/fechasCorte";
import { currentMonth } from "../../lib/finanzas";
import { useT } from "../../i18n/index.jsx";
import { esDeHoy, isPending, pasaASinSustentar, porAceptar, sortPending, terminadosPorPasar } from "../../lib/pendientes";
import { listMyMultasRequest } from "../../lib/multas.api";
import { getSinSustentarRequest, listRecordsRequest } from "../../lib/records.api";
import { MisServiciosContent } from "../servicios/MisServiciosPage";
import { getMyDrivingStyleRequest, getMyProgressRequest } from "../../lib/metas.api";
import { KmPendientes } from "../../components/chofer/KmPendientes";

// Mes (AAAA-MM) de Roma de una fecha: el mismo criterio que el servidor.
const romeMonth = (value) => new Date(value).toLocaleDateString("en-CA", { timeZone: "Europe/Rome" }).slice(0, 7);

export const ChoferDashboardPage = ({ vista = "menu" }) => {
  const [records, setRecords] = useState(null);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(null);
  const [estilo, setEstilo] = useState(null);
  const [sinSustentar, setSinSustentar] = useState(null);
  // El modal abierto y el mes van en la direccion (?ver=servicios&mes=2026-11): al volver de un servicio aparece otra vez, y el boton
  // "atras" del celular cierra el modal como si fuera una pantalla.
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const ver = params.get("ver");
  // Multas que la oficina le envio (no dependen del mes).
  const [multas, setMultas] = useState([]);

  // Mes que muestra "Mi rendimiento" (meta, km, estilo de manejo y sin sustentar): el actual o el que elija con < >.
  const [month, setMonth] = useState(() => params.get("mes") ?? currentMonth());
  const monthRef = useRef(month);

  // Lo que depende del mes. Si se cambia de mes antes de que llegue una respuesta, la vieja se descarta.
  const loadMonth = useCallback((m) => {
    const apply = (setter) => (value) => {
      if (monthRef.current === m) setter(value);
    };
    // La meta es un extra: si falla, el resto del dashboard se ve igual.
    getMyProgressRequest(m)
      .then(apply(setProgress))
      .catch(() => {});
    // Registros sin sustentar (peajes y carburante): tambien un extra, no frena el resto.
    getSinSustentarRequest(m)
      .then(apply(setSinSustentar))
      .catch(() => {});
    // El estilo de manejo viene del GPS y puede tardar: va aparte para no demorar el resto de la tarjeta.
    getMyDrivingStyleRequest(m)
      .then(apply(setEstilo))
      .catch(() => {});
  }, []);

  const changeMonth = (m) => {
    monthRef.current = m;
    setProgress(null);
    setSinSustentar(null);
    setEstilo(null);
    setMonth(m);
    loadMonth(m);
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("mes", m);
      return next;
    }, { replace: true, state: location.state });
  };

  const abrir = (nombre) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("ver", nombre);
      return next;
    }, { state: { modal: true } });

  const cerrar = () => {
    if (location.state?.modal) return navigate(-1);
    return setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("ver");
      return next;
    }, { replace: true });
  };

  const load = useCallback(() => {
    setError("");
    listRecordsRequest()
      .then(setRecords)
      .catch((err) => setError(parseApiError(err).message));
    loadMonth(monthRef.current);
    // Extra: si falla, el resto del dashboard se ve igual.
    listMyMultasRequest()
      .then(setMultas)
      .catch(() => {});
  }, [loadMonth]);

  useEffect(() => {
    load();
  }, [load]);

  // Al cerrar un servicio con "Guardar y salir" se recarga solo la lista de servicios (Mis servicios pendientes), no todo el dashboard.
  const { version: recordsVersion } = useDataRefresh("records");
  const seenRecordsVersion = useRef(recordsVersion);
  useEffect(() => {
    if (seenRecordsVersion.current === recordsVersion) return;
    seenRecordsVersion.current = recordsVersion;
    listRecordsRequest()
      .then(setRecords)
      .catch(() => {});
  }, [recordsVersion]);

  // Al volver de una pantalla abierta encima (un servicio) se actualiza todo: pudo subir peajes, carburante u horas.
  const overlayAbierto = useOverlayAbierto();
  const habiaOverlay = useRef(overlayAbierto);
  useEffect(() => {
    if (habiaOverlay.current && !overlayAbierto) load();
    habiaOverlay.current = overlayAbierto;
  }, [overlayAbierto, load]);

  // Los servicios que aun no tienen su estilo de manejo se piden de a uno al GPS en segundo plano: mientras se calcula, se vuelve a consultar
  // cada tanto (hasta unos 5 minutos) para que el porcentaje aparezca solo.
  const calculandoEstilo = Boolean(estilo?.calculando);
  useEffect(() => {
    if (!calculandoEstilo) return undefined;
    let tries = 0;
    const id = setInterval(() => {
      tries += 1;
      if (tries > 15) return clearInterval(id);
      const m = monthRef.current;
      getMyDrivingStyleRequest(m)
        .then((value) => monthRef.current === m && setEstilo(value))
        .catch(() => {});
      return undefined;
    }, 20000);
    return () => clearInterval(id);
  }, [calculandoEstilo]);

  // Al entrar a la app: con algo pendiente se abre "Pendientes"; sin nada, el menú. Solo la primera vez de cada sesion, para poder volver al menú.
  const tienePendientes = Boolean(
    records && (records.some((r) => porAceptar(r) || esDeHoy(r)) || records.some((r) => r.origen && !r.traspasoHora && r.estado !== "ANNULLATO" && desdeCorte(r.fechaServicio)) || records.some((r) => isPending(r))),
  );
  useEffect(() => {
    if (vista !== "menu" || !records || sessionStorage.getItem("chofer-inicio-visto")) return;
    sessionStorage.setItem("chofer-inicio-visto", "1");
    if (tienePendientes) navigate("/pendientes", { replace: true });
  }, [vista, records, tienePendientes, navigate]);

  const actions = useCerrarServicio(load);
  const t = useT();
  // Alerta de multa: hay alguna enviada por la oficina que todavia no esta resuelta (pagada, o descontada si la paga la empresa).
  const multaAlerta = multas.some((m) => !(m.quienPaga === "A_DESCONTAR" ? m.descontado : m.pagado));
  const monthName = t(`month.${Number(month.slice(5, 7))}`).replace(/^./, (c) => c.toUpperCase());

  if (error) return <Alert>{error}</Alert>;

  if (!records) return <PageLoader />;

  // Solo lo que le pide algo: terminar el servicio, cargar horas, declarar peajes o carburante. Los del mes que se esta viendo.
  const pendingServices = records
    .filter((r) => isPending(r) && romeMonth(r.fechaServicio) === month)
    .sort(sortPending);
  // Servicios que otro chofer no pudo terminar y se le asignaron a este: falta la hora de recepcion.
  const awaitingReception = records.filter(
    (r) => r.origen && !r.traspasoHora && r.estado !== "ANNULLATO" && desdeCorte(r.fechaServicio)
  );
  // La tarjeta "Mis servicios" cuenta solo los del mes elegido.
  const myServiceCounts = computeMyServiceCounts(records.filter((r) => romeMonth(r.fechaServicio) === month));

  return (
    <div className="flex flex-col gap-5">
      {(vista === "menu" || vista === "pendientes") && <KmPendientes onChanged={load} />}

      {vista === "pendientes" && awaitingReception.length > 0 && (
        <GlassCard className="border border-warning-500/30">
          <div className="flex flex-col divide-y divide-line/10">
            {awaitingReception.map((record) => (
              <RecepcionPaqueteCard key={record.id} record={record} onDone={load} className="py-3 first:pt-0 last:pb-0" />
            ))}
          </div>
        </GlassCard>
      )}

      {vista === "menu" && (
      <RendimientoCard
        month={month}
        onMonthChange={changeMonth}
        progress={progress}
        estilo={estilo}
        onOpenMeta={() => abrir("meta")}
        onOpenEstilo={() => abrir("estilo")}
        multaAlerta={multaAlerta}
      />
      )}

      {vista === "menu" && (
      <ResumenServiciosCard
        counts={myServiceCounts}
        monthLabel={monthName}
        sinSustentar={sinSustentar}
        atrasados={pendingServices.filter((r) => pasaASinSustentar(r)).length}
        onOpen={() => abrir("servicios")}
        onOpenPendientes={() => abrir("pendientes")}
      />
      )}

      {vista === "pendientes" && <ServiciosDeHoy records={records} actions={actions} onChanged={load} />}

      {vista === "pendientes" && <PaquetesEntrantes onChanged={load} />}

      {vista === "pendientes" && !records.some((r) => porAceptar(r) || esDeHoy(r)) && terminadosPorPasar(records).length === 0 && awaitingReception.length === 0 && (
        <div className="glass-surface flex flex-col items-center gap-3 rounded-3xl px-5 py-10 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-line/10 text-ink-400">
            <ClipboardListIcon className="h-8 w-8" />
          </span>
          <p className="text-[16px] font-semibold text-ink-50">Aún no tienes servicios asignados</p>
          <p className="text-[13px] text-ink-400">Cuando la oficina te asigne uno, aparecerá aquí.</p>
        </div>
      )}


      <ServiciosPendientesModal
        open={ver === "pendientes"}
        services={pendingServices}
        openingId={actions.openingId}
        uploadingId={actions.uploadingId}
        errors={actions.errors}
        onClose={actions.onClose}
        onUpload={actions.onUpload}
        onDismiss={cerrar}
      />

      <EstiloManejoModal
        open={ver === "estilo"}
        month={month}
        monthLabel={monthName}
        multas={multas}
        onMultasChanged={() => listMyMultasRequest().then(setMultas).catch(() => {})}
        onDismiss={cerrar}
      />

      <RendimientoModal open={ver === "meta"} month={month} monthLabel={monthName} progress={progress} onDismiss={cerrar} />

      <SheetModal
        open={ver === "servicios"}
        title="Mis servicios"
        onDismiss={cerrar}
        headerExtra={<MesSelector month={month} onChange={changeMonth} />}
      >
        <MisServiciosContent records={records} error="" actions={actions} showTitle={false} month={month} onMonthChange={changeMonth} />
      </SheetModal>

      {actions.modal}
    </div>
  );
};
