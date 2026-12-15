import { useCallback, useEffect, useRef, useState } from "react";
import { MancatoBanner } from "../../components/chofer/MancatoBanner";
import { MesSelector } from "../../components/chofer/MesSelector";
import { EstiloManejoModal } from "../../components/chofer/EstiloManejoModal";
import { RendimientoCard } from "../../components/chofer/RendimientoCard";
import { RendimientoModal } from "../../components/chofer/RendimientoModal";
import { ResumenServiciosCard } from "../../components/chofer/ResumenServiciosCard";
import { ServiciosPendientesModal } from "../../components/chofer/ServiciosPendientesCard";
import { RecepcionPaqueteCard } from "../../components/horas/RecepcionPaqueteCard";
import { Alert } from "../../components/ui/Alert";
import { SheetModal } from "../../components/ui/SheetModal";
import { GlassCard } from "../../components/ui/GlassCard";
import { PageLoader } from "../../components/ui/PageLoader";
import { useDataRefresh } from "../../context/DataRefreshContext";
import { useCerrarServicio } from "../../hooks/useCerrarServicio";
import { parseApiError } from "../../lib/api";
import { computeMyServiceCounts } from "../../lib/dashboardStats";
import { desdeCorte } from "../../lib/fechasCorte";
import { currentMonth } from "../../lib/finanzas";
import { useT } from "../../i18n/index.jsx";
import { isPending, sortPending } from "../../lib/pendientes";
import { listMyMultasRequest } from "../../lib/multas.api";
import { getSinSustentarRequest, listRecordsRequest } from "../../lib/records.api";
import { MisServiciosContent } from "../servicios/MisServiciosPage";
import { getMyDrivingStyleRequest, getMyProgressRequest } from "../../lib/metas.api";

// Mes (AAAA-MM) de Roma de una fecha: el mismo criterio que el servidor.
const romeMonth = (value) => new Date(value).toLocaleDateString("en-CA", { timeZone: "Europe/Rome" }).slice(0, 7);

export const ChoferDashboardPage = () => {
  const [records, setRecords] = useState(null);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(null);
  const [estilo, setEstilo] = useState(null);
  const [sinSustentar, setSinSustentar] = useState(null);
  const [pendientesOpen, setPendientesOpen] = useState(false);
  const [metaOpen, setMetaOpen] = useState(false);
  const [estiloOpen, setEstiloOpen] = useState(false);
  // Multas que la oficina le envio (no dependen del mes).
  const [multas, setMultas] = useState([]);
  const [serviciosOpen, setServiciosOpen] = useState(false);

  // Mes que muestra "Mi rendimiento" (meta, km, estilo de manejo y sin sustentar): el actual o el que elija con < >.
  const [month, setMonth] = useState(currentMonth);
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
  const myServiceCounts = computeMyServiceCounts(records);

  return (
    <div className="flex flex-col gap-5">
      {awaitingReception.length > 0 && (
        <GlassCard className="border border-warning-500/30">
          <div className="flex flex-col divide-y divide-line/10">
            {awaitingReception.map((record) => (
              <RecepcionPaqueteCard key={record.id} record={record} onDone={load} className="py-3 first:pt-0 last:pb-0" />
            ))}
          </div>
        </GlassCard>
      )}

      <RendimientoCard
        month={month}
        onMonthChange={changeMonth}
        progress={progress}
        estilo={estilo}
        sinSustentar={sinSustentar}
        pendientes={pendingServices.length}
        onOpenPendientes={() => setPendientesOpen(true)}
        onOpenMeta={() => setMetaOpen(true)}
        onOpenEstilo={() => setEstiloOpen(true)}
        multaAlerta={multaAlerta}
      />

      <ResumenServiciosCard counts={myServiceCounts} onOpen={() => setServiciosOpen(true)} />

      <MancatoBanner />

      <ServiciosPendientesModal
        open={pendientesOpen}
        services={pendingServices}
        openingId={actions.openingId}
        uploadingId={actions.uploadingId}
        errors={actions.errors}
        onClose={actions.onClose}
        onUpload={actions.onUpload}
        onDismiss={() => setPendientesOpen(false)}
      />

      <EstiloManejoModal
        open={estiloOpen}
        month={month}
        monthLabel={monthName}
        estilo={estilo}
        multas={multas}
        onMultasChanged={() => listMyMultasRequest().then(setMultas).catch(() => {})}
        onDismiss={() => setEstiloOpen(false)}
      />

      <RendimientoModal open={metaOpen} month={month} monthLabel={monthName} progress={progress} onDismiss={() => setMetaOpen(false)} />

      <SheetModal
        open={serviciosOpen}
        title="Mis servicios"
        onDismiss={() => setServiciosOpen(false)}
        wide
        headerExtra={<MesSelector month={month} onChange={changeMonth} />}
      >
        <MisServiciosContent records={records} error="" actions={actions} showTitle={false} month={month} onMonthChange={changeMonth} />
      </SheetModal>

      {actions.modal}
    </div>
  );
};
