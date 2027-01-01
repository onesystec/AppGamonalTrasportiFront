import { FotosServicio } from "../../components/records/FotosServicio";
import { ImprimirServicios } from "../../components/records/ImprimirServicios";
import { useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { EmbebidoContext } from "../../context/EmbebidoContext";
import { useEsCelular } from "../../hooks/useEsCelular";
import { horaSalidaGiro } from "../../lib/giro";
import { EsperaServicio } from "../../components/records/EsperaServicio";
import { FaltantesCard } from "../../components/records/FaltantesPanel";
import { SubirDocumentosServicio } from "../../components/records/SubirDocumentosServicio";
import { ViajeCompactoCard } from "../../components/records/ViajeCompactoCard";
import { BackLink } from "../../components/ui/BackLink";
import { useCloseOverlay } from "../../hooks/useCloseOverlay";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { AceptacionChoferCard } from "../../components/records/AceptacionChoferCard";
import { CerrarServicioModal } from "../../components/horas/CerrarServicioModal";
import { HorasEstadoChip } from "../../components/horas/HorasEstadoChip";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { ClientAutocomplete } from "../../components/ui/ClientAutocomplete";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import { GlassCard } from "../../components/ui/GlassCard";
import { SearchableSelect } from "../../components/ui/SearchableSelect";
import { PageLoader } from "../../components/ui/PageLoader";
import { CameraPickButton } from "../../components/ui/CameraPickButton";
import { Spinner } from "../../components/ui/Spinner";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { Select } from "../../components/ui/Select";
import { TextField } from "../../components/ui/TextField";
import { Textarea } from "../../components/ui/Textarea";
import { MercanciaFields, MERCANCIA_VACIA } from "../../components/records/MercanciaFields";
import { PanelServicio } from "../../components/records/PanelServicio";
import { HistorialMatriculas } from "../../components/records/HistorialMatriculas";
import { RecorridoCard } from "../../components/records/RecorridoCard";
import { TextoOrigen } from "../../components/records/TextoOrigen";
import { SlideOverPanel } from "../../components/ui/SlideOverPanel";
import { CircuitoDetalle } from "../../components/records/CircuitoDetalle";
import { FechasAviso } from "../../components/records/FechasAviso";
import { ReprogramacionModal } from "../../components/records/ReprogramacionModal";
import { KmPagoPanel } from "../../components/records/KmPagoPanel";
import { AvisosDescripcion } from "../../components/records/AvisosDescripcion";
import { analizarDescripcion, autocompletarCampos } from "../../lib/descripcionServicio";
import { AnularModal } from "../../components/records/AnularModal";
import { KmDeclararModal } from "../../components/chofer/KmDeclararModal";
import { AnularPanel, anularError, buildAnularBody, emptyAnular } from "../../components/records/AnularPanel";
import { MOTIVO_LABEL, ReprogramacionPanel, buildReprogBody, emptyReprog, reprogError } from "../../components/records/ReprogramacionPanel";
import { combineStopAddress, StopListEditor } from "../../components/records/StopListEditor";
import { buildSalidaPayload } from "../../components/records/SalidaField";
import { useAuth } from "../../context/AuthContext";
import { useDataRefresh } from "../../context/DataRefreshContext";
import { parseApiError } from "../../lib/api";
import { listClientsRequest } from "../../lib/clients.api";
import {
  APLICATIVO_OPTIONS,
  TIPO_PEDIDO_OPTIONS,
  RECORD_STATUS_OPTIONS,
  TIPO_ARCHIVO_LABELS,
  ZONA_LABELS,
  ZONA_OPTIONS,
  destinoSugerencias,
  salidaPorDefectoLabel,
  SALIDA_SUGERENCIAS,
} from "../../lib/constants";
import {
  formatCurrency,
  formatDateTime,
  formatRomeDateTime,
  toRomeDateTimeInputValue,
} from "../../lib/format";
import {
  deleteRecordRequest,
  deshacerReprogramacionRequest,
  aprobarCierreRequest,
  rechazarCierreRequest,
  EVENTO_SERVICIO_CAMBIADO,
  getRecordRequest,
  listRecordFilesRequest,
  reprogramarRecordRequest,
  anularRecordRequest,
  anotarKmReprogramadoRequest,
  updateRecordRequest,
  uploadRecordFileRequest,
  resendBollaRequest,
} from "../../lib/records.api";
import { formatHours, pagaPorKm } from "../../lib/horas";
import { CambiosDelServicio } from "../../components/solicitudes/CambiosButton";
import { nombrePais, paisOptions } from "../../lib/paises";
import { listUsersRequest } from "../../lib/users.api";
import { listVehiclesRequest } from "../../lib/vehicles.api";
import { AplicativoDhl } from "../../components/records/AplicativoDhl";
import { PasarChoferModal } from "../../components/records/PasarChoferModal";
import { useT } from "../../i18n/index.jsx";
import { createPortal } from "react-dom";
import { PasarPaqueteModal } from "../../components/chofer/PasarPaqueteModal";
import { sePuedePasar } from "../../lib/pendientes";
import { PackageUpIcon } from "../../components/ui/icons";

// Jornada declarada por el chofer (inicio/fin, espera, pausa) y su estado de aprobacion. El chofer
// puede cargarla o corregirla mientras no este aprobada; la oficina las revisa en Finanzas > Horas.
// "isChofer" aqui es quien declara las horas: el chofer, o un Admin/Responsable que manejo este servicio.
const JornadaOfService = ({ record, isChofer, onOpenHours, submitsRef, onReload }) => {
  const location = useLocation();
  const viaje = record.compactado;
  // Servicio que no es el principal de un viaje compacto: las horas son las del viaje, se cargan en el principal.
  if (viaje && !viaje.principal) {
    return (
      <div className="mt-6 border-t border-line/10 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[13px] font-medium uppercase tracking-wide text-ink-400">Horas trabajadas</h3>
          <HorasEstadoChip estado={viaje.principalHoras} />
        </div>
        <p className="mt-2 text-[13px] text-ink-300">
          Las horas de este viaje se cargan una sola vez, en{" "}
          <Link
            to={`/records/${viaje.principalId}`}
            state={{ backgroundLocation: location.state?.backgroundLocation ?? location }}
            replace
            className="font-semibold text-accent-300 hover:underline"
          >
            {viaje.principalCodigo}
          </Link>
          .{" "}
          {viaje.principalHoras
            ? "Ya están cargadas (estado arriba)."
            : isChofer
              ? "Todavía no las cargaste."
              : "El chofer todavía no las cargó."}
        </p>
      </div>
    );
  }
  const j = record.jornada ?? {};
  // Desde el pago por km no hay horas declaradas: se muestra el cierre del servicio (espera y bolla).
  if (pagaPorKm(record)) {
    const finished = ["CONSEGNATO", "RITIRATO"].includes(record.estado);
    const canClose = isChofer && !["ANNULLATO", "RISCHEDULATO"].includes(record.estado);
    return (
      <div className="mt-6 border-t border-line/10 pt-6">
        <h3 className="text-[13px] font-medium uppercase tracking-wide text-ink-400">Cierre del servicio</h3>
        {/* Terminado: la espera se ve y se edita aqui mismo (la bolla y los demas archivos ya estan mas abajo). */}
        {finished && canClose && <EsperaServicio record={record} submitsRef={submitsRef} onSaved={onReload} />}
        {finished && !canClose && <p className="mt-2 text-[13px] text-ink-300">Espera declarada: {j.esperaMin ?? 0} min.</p>}
        {!finished && canClose && (
          <Button className="mt-3 sm:w-auto sm:px-5 sm:py-2 sm:text-[13px]" onClick={onOpenHours}>
            {record.retiroPendiente ? "Confirmar retiro" : "Terminar servicio"}
          </Button>
        )}
      </div>
    );
  }
  // Un servicio reprogramado por la oficina tambien se carga: el chofer manejo hasta ahi y se le paga.
  const delivered = ["CONSEGNATO", "RITIRATO", "IN_CONSEGNA"].includes(record.estado) || (record.estado === "RISCHEDULATO" && Boolean(record.reprogramado)) || (record.estado === "ANNULLATO" && Boolean(record.anulado));
  const canLoad = isChofer && delivered && j.estado !== "APROBADAS" && j.estado !== "PENDIENTE";
  const canEdit = isChofer && j.estado === "PENDIENTE";
  return (
    <div className="mt-6 border-t border-line/10 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[13px] font-medium uppercase tracking-wide text-ink-400">Horas trabajadas</h3>
        <HorasEstadoChip estado={j.estado} />
      </div>
      {j.estado ? (
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {j.inicio && <InfoRow label="Inicio" value={formatRomeDateTime(j.inicio)} />}
          {j.fin && <InfoRow label="Fin" value={formatRomeDateTime(j.fin)} />}
          <InfoRow label="Dia / noche" value={`${formatHours(j.horasDia)} / ${formatHours(j.horasNoche)}`} />
          <InfoRow label="Espera" value={`${j.esperaMin} min`} />
          <InfoRow label="Pausa no trabajada" value={`${j.pausaMin} min`} />
        </div>
      ) : (
        <p className="mt-2 text-[13px] text-ink-400">El chofer todavia no cargo sus horas.</p>
      )}
      {j.estado === "APROBADAS" && j.auto && (
        <p className="mt-3 rounded-lg bg-success-500/10 px-3 py-2 text-[12px] text-ink-200">
          <b className="text-success-500">Aprobadas automáticamente:</b> las horas y los km quedaron dentro de lo planificado
          (circuito, ruta{record.compactado ? " y viaje" : ""}), así que no pasaron por la cola de aprobación.
        </p>
      )}
      {j.nota && (
        <p className="mt-3 rounded-lg bg-line/5 px-3 py-2 text-[12px] text-ink-200">
          <b className="text-ink-50">Nota del responsable:</b> {j.nota}
        </p>
      )}
      {(canLoad || canEdit) && (
        <Button className="mt-3 sm:w-auto sm:px-5 sm:py-2 sm:text-[13px]" onClick={onOpenHours}>
          {j.estado === "DEVUELTAS" ? "Corregir horas" : canEdit ? "Editar horas enviadas" : "Cargar horas"}
        </Button>
      )}
    </div>
  );
};

// Traspaso entre choferes: quien termino el servicio (si el chofer asignado no pudo) o de quien se recibio, y donde se paso
// el paquete. El chofer que recibe ya no indica ninguna hora: su servicio arranca solo.
const TraspasoOfService = ({ record, isChofer }) => {
  const { relevo, origen } = record;
  if (!relevo && !origen) return null;
  const name = (p) => (p ? `${p.nombre} ${p.apellido}` : "otro chofer");

  return (
    <div className="mt-6 rounded-xl border border-accent-500/30 bg-accent-500/5 px-4 py-3">
      <h3 className="text-[13px] font-medium uppercase tracking-wide text-ink-400">Traspaso entre choferes</h3>
      {relevo && (
        <p className="mt-1.5 text-[14px] text-ink-100">
          Lo termino <b>{name(relevo.chofer)}</b>
          {relevo.lugar ? `, en ${relevo.lugar}` : ""}
          {relevo.traspasoHora ? `, que recibio el paquete el ${formatRomeDateTime(relevo.traspasoHora)}` : ""}.{" "}
          <Link to={`/records/${relevo.recordId}`} className="font-medium text-accent-400 hover:text-accent-300">
            Ver su servicio &rarr;
          </Link>
        </p>
      )}
      {origen && (
        <>
          <p className="mt-1.5 text-[14px] text-ink-100">
            Recibido de <b>{name(origen.chofer)}</b> (servicio{" "}
            <Link to={`/records/${origen.recordId}`} className="font-medium text-accent-400 hover:text-accent-300">
              {origen.codigo}
            </Link>
            ){origen.lugar ? ` en ${origen.lugar}` : ""}.{" "}
            {record.traspasoHora && `Recibio el paquete el ${formatRomeDateTime(record.traspasoHora)}.`}
          </p>
        </>
      )}
      {isChofer && relevo && (
        <p className="mt-1 text-[12px] text-ink-400">
          Tu jornada no termina al entregar el paquete: termina cuando vuelves al lugar de espera.
        </p>
      )}
    </div>
  );
};

// El chofer que tiene (o tuvo) el paquete puede pasarlo desde el propio servicio, por si no lo hizo antes (ver sePuedePasar).
const PasarDesdeServicio = ({ record, onReload }) => {
  const { user } = useAuth();
  const t = useT();
  const [abierto, setAbierto] = useState(false);
  const estado = record.driver?.id === user?.id ? sePuedePasar(record) : null;
  if (!estado) return null;

  return (
    <div className="mt-4 rounded-2xl border border-line/10 bg-line/[0.04] p-4">
      <p className="text-[13px] text-ink-300">{t(estado === "VENCIDO" ? "pase.tooOld" : record.estado === "CONSEGNATO" ? "pase.finishedHint" : "pase.suggest")}</p>
      {estado === "SI" && (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="glass-surface-sm mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-[15px] font-semibold text-ink-50 transition hover:bg-line/10"
        >
          <PackageUpIcon className="h-5 w-5 text-brand" />
          {t("pase.pass")}
        </button>
      )}
      {/* Fuera de la tarjeta: su efecto de vidrio dejaria la ventana encerrada adentro. */}
      {abierto &&
        createPortal(
          <PasarPaqueteModal
            record={record}
            onDismiss={() => setAbierto(false)}
            onDone={() => {
              setAbierto(false);
              onReload();
            }}
          />,
          document.body
        )}
    </div>
  );
};

// Reprogramacion: del servicio reprogramado, los km que hizo el chofer y el servicio nuevo; del servicio nuevo, de cual viene.
// La oficina puede deshacerla mientras el servicio nuevo no tenga movimiento.
// Pedido del chofer de reprogramar o anular: la oficina lo aprueba (se aplica con los km y las horas de espera que cargo el chofer) o lo rechaza.
const CierreSolicitadoCard = ({ record, isChofer, onChanged }) => {
  const p = record.cierreSolicitado;
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  if (!p) return null;
  const anulado = p.tipo === "ANULADO";
  const resolver = (accion) => async () => {
    setBusy(accion);
    setError("");
    try {
      await (accion === "aprobar" ? aprobarCierreRequest : rechazarCierreRequest)(record.id);
      onChanged();
    } catch (err) {
      setError(parseApiError(err).message);
      setBusy("");
    }
  };
  return (
    <div className="mt-6 rounded-xl border border-warning-500/40 bg-warning-500/10 px-4 py-3">
      <h3 className="text-[13px] font-medium uppercase tracking-wide text-warning-500">
        {anulado ? "Anulación" : "Reprogramación"} pedida por el chofer
      </h3>
      <p className="mt-1.5 text-[14px] text-ink-100">
        Km recorridos: <b>{p.kmHechos}</b> · Horas de espera: <b>{p.horasEspera}</b>
        {!anulado && p.nuevaEta ? <> · Nueva entrega: <b>{formatDateTime(p.nuevaEta)}</b></> : null}
        {p.hasta ? <> · Llegó hasta: <b>{p.hasta}</b></> : null}
      </p>
      {!isChofer && (p.kmHechos > 0 || p.horasEspera > 0) && (
        <p className="mt-1 text-[12px] text-ink-400">
          Al aprobar, el servicio se {anulado ? "anula" : "reprograma"} enseguida. Los km y la espera quedan por aprobar en Finanzas &gt; Km.
        </p>
      )}
      {isChofer ? (
        <p className="mt-2 text-[13px] text-ink-300">Esperando la aprobación del supervisor.</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button className="!w-auto px-5 !py-2" loading={busy === "aprobar"} disabled={Boolean(busy)} onClick={() => void resolver("aprobar")()}>
            Aprobar
          </Button>
          <Button variant="ghost" className="!w-auto px-5 !py-2" loading={busy === "rechazar"} disabled={Boolean(busy)} onClick={() => void resolver("rechazar")()}>
            Rechazar
          </Button>
        </div>
      )}
      <Alert>{error}</Alert>
    </div>
  );
};

const ReprogramacionOfService = ({ record, isChofer, onChanged, onEditKm }) => {
  const { reprogramado, reprogramadoDe } = record;
  const [confirming, setConfirming] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [error, setError] = useState("");
  // La oficina anota o corrige los km aqui (con km por aprobar se resuelven en Finanzas > Km).
  const puedeAnotarKm = !isChofer && record.estado === "RISCHEDULATO" && record.reclamoKm?.estado !== "POR_APROBAR";
  if (!reprogramado && !reprogramadoDe && (isChofer || record.estado !== "RISCHEDULATO")) return null;

  const undo = async () => {
    setUndoing(true);
    setError("");
    try {
      await deshacerReprogramacionRequest(record.id);
      setConfirming(false);
      onChanged();
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setUndoing(false);
    }
  };

  return (
    <div className="mt-6 rounded-xl border border-status-rischedulato/30 bg-status-rischedulato/5 px-4 py-3">
      <h3 className="text-[13px] font-medium uppercase tracking-wide text-ink-400">Reprogramacion</h3>
      {!reprogramado && record.estado === "RISCHEDULATO" && (
        <p className="mt-1.5 text-[14px] text-ink-100">Reprogramado sin km recorridos: no se factura ni se paga.</p>
      )}
      {reprogramado && (
        <>
          <p className="mt-1.5 text-[14px] text-ink-100">
            {reprogramado.kmHechos > 0 && !isChofer ? (
              <>
                El chofer hizo <b>{reprogramado.kmHechos} km</b>
                {reprogramado.kmPlanificados > 0 ? ` de ${reprogramado.kmPlanificados}` : ""}; se facturan y se pagan.{" "}
              </>
            ) : (
              "Reprogramado. "
            )}
            {reprogramado.motivo ? `Motivo: ${MOTIVO_LABEL[reprogramado.motivo] ?? reprogramado.motivo}. ` : ""}
            {reprogramado.nuevoId && (
              <>
                Reprogramado como{" "}
                <Link to={`/records/${reprogramado.nuevoId}`} className="font-medium text-accent-400 hover:text-accent-300">
                  {reprogramado.nuevoCodigo} &rarr;
                </Link>
              </>
            )}
          </p>
          {!isChofer && reprogramado.nuevoId && (
            <div className="mt-2">
              <button type="button" onClick={() => setConfirming(true)} className="text-[13px] font-medium text-danger-500 hover:brightness-110">
                Deshacer la reprogramacion
              </button>
            </div>
          )}
        </>
      )}
      {puedeAnotarKm && (
        <div className="mt-2">
          <button type="button" onClick={onEditKm} className="text-[13px] font-medium text-accent-400 hover:text-accent-300">
            {reprogramado?.kmHechos > 0 ? "Corregir los km recorridos" : "Anotar km recorridos"}
          </button>
        </div>
      )}
      {reprogramadoDe && (
        <p className="mt-1.5 text-[14px] text-ink-100">
          Reprogramacion de{" "}
          <Link to={`/records/${reprogramadoDe.recordId}`} className="font-medium text-accent-400 hover:text-accent-300">
            {reprogramadoDe.codigo ?? "otro servicio"} &rarr;
          </Link>
        </p>
      )}
      <ConfirmModal
        open={confirming}
        title="Deshacer la reprogramacion"
        description={`Se borra el servicio nuevo ${reprogramado?.nuevoCodigo ?? ""} y ${record.codigo} vuelve a su estado y sus km originales. Solo se puede si el servicio nuevo todavia no tiene movimiento.`}
        confirmLabel="Deshacer"
        error={error}
        loading={undoing}
        onConfirm={undo}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
};

// Km que reclama el chofer por este servicio anulado o reprogramado (ver Finanzas > Km): no cuentan hasta que se aprueban.
const ReclamoKmCard = ({ record, isChofer, onChanged }) => {
  const [declarando, setDeclarando] = useState(false);
  const reclamo = record.reclamoKm;
  if (!reclamo) return null;
  const vencido = reclamo.estado === "POR_DECLARAR" && new Date(reclamo.plazoAt).getTime() < Date.now();
  const km = reclamo.estado === "APROBADO" ? reclamo.resolucion?.km : reclamo.declarado?.km;
  const texto = {
    POR_DECLARAR: vencido ? "Pasó el plazo sin declarar los km: los carga la oficina." : `Faltan declarar los km (hasta el ${formatDateTime(reclamo.plazoAt)}).`,
    POR_APROBAR: `${km} km declarados, esperando aprobación. Todavía no cuentan.`,
    APROBADO: `${km} km aprobados.`,
    RECHAZADO: "Los km no se aprobaron.",
  }[reclamo.estado];
  return (
    <div className="mt-6 rounded-xl border border-warning-500/40 bg-warning-500/10 px-4 py-3">
      <h3 className="text-[13px] font-medium uppercase tracking-wide text-warning-500">Km del chofer</h3>
      <p className="mt-1.5 text-[14px] text-ink-100">
        {texto}
        {reclamo.resolucion?.motivo ? ` ${reclamo.resolucion.motivo}` : ""}
      </p>
      {isChofer && reclamo.estado === "POR_DECLARAR" && !vencido && (
        <Button className="mt-3 !w-auto px-5 !py-2" onClick={() => setDeclarando(true)}>
          Declarar km
        </Button>
      )}
      {!isChofer && reclamo.estado !== "APROBADO" && (
        <Link to="/finanzas/km" className="mt-2 inline-block text-[13px] font-semibold text-accent-400 hover:text-accent-300">
          Revisar en Finanzas &gt; Km
        </Link>
      )}
      {declarando &&
        createPortal(
          <KmDeclararModal
            item={record}
            onDismiss={() => setDeclarando(false)}
            onDone={() => {
              setDeclarando(false);
              onChanged();
            }}
          />,
          document.body
        )}
    </div>
  );
};

// Servicio anulado: si el chofer ya habia manejado, los km que hizo (se facturan y se pagan). La oficina puede anotarlos o corregirlos.
const AnuladoOfService = ({ record, isChofer, onEditKm }) => {
  if (record.estado !== "ANNULLATO") return null;
  const { anulado } = record;
  if (isChofer && !anulado) return null;
  return (
    <div className="mt-6 rounded-xl border border-danger-500/30 bg-danger-500/5 px-4 py-3">
      <h3 className="text-[13px] font-medium uppercase tracking-wide text-ink-400">Anulacion</h3>
      <p className="mt-1.5 text-[14px] text-ink-100">
        {anulado?.kmHechos != null && !isChofer ? (
          <>
            El chofer recorrio <b>{anulado.kmHechos} km</b>
            {anulado.soloIda ? ` (${anulado.kmIngresados} de ida y otros tantos de vuelta)` : ""} antes de la anulacion
            {anulado.kmPlanificados ? ` (el servicio tenia ${anulado.kmPlanificados} km)` : ""}; se facturan y se pagan.
            {anulado.nota ? ` ${anulado.nota}` : ""}
          </>
        ) : anulado ? (
          "Anulado despues de que el chofer ya habia salido: se paga por los km recorridos."
        ) : (
          "Anulado sin km recorridos: no se factura ni se paga."
        )}
      </p>
      {/* Con km por aprobar se resuelven en Finanzas > Km, no aqui. */}
      {!isChofer && record.reclamoKm?.estado !== "POR_APROBAR" && (
        <div className="mt-2">
          <button type="button" onClick={onEditKm} className="text-[13px] font-medium text-accent-400 hover:text-accent-300">
            {anulado ? "Corregir los km recorridos" : "Anotar km recorridos"}
          </button>
        </div>
      )}
    </div>
  );
};

// Peajes (mancato pagamento) que el sistema asigno a este servicio, con cuantos fueron de ida y
// de vuelta. Un servicio puede tener varios en cada tramo.
const MancatosOfService = ({ mancatos }) => {
  const location = useLocation();
  if (!mancatos || mancatos.length === 0) return null;
  const ida = mancatos.filter((m) => m.tramo === "IDA").length;
  const vuelta = mancatos.filter((m) => m.tramo === "VUELTA").length;
  const total = mancatos.reduce((sum, m) => sum + m.costo, 0);

  return (
    <div className="mt-6 border-t border-line/10 pt-6">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[13px] font-medium uppercase tracking-wide text-ink-400">
          Peajes (mancato pagamento)
        </h3>
        <span className="text-[12px] text-ink-400">
          {mancatos.length} {mancatos.length === 1 ? "peaje" : "peajes"} - {ida} de ida, {vuelta} de vuelta -{" "}
          {formatCurrency(total)}
        </span>
      </div>
      <ul className="flex flex-col gap-1.5">
        {mancatos.map((m) => (
          <li key={m.id}>
            <Link
              to={`/finanzas/mancato/${m.id}`}
              state={{ backgroundLocation: location }}
              className="flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-lg bg-line/[0.06] px-3 py-2 text-[13px] transition-colors hover:bg-line/10"
            >
              <span className="font-medium text-ink-50">#{m.numero}</span>
              <span className="text-ink-300">{formatRomeDateTime(m.fechaHoraTransito)}</span>
              {m.tramo && (
                <span className="rounded-full bg-line/10 px-2 py-0.5 text-[11px] text-ink-200">
                  {m.tramo === "IDA" ? "Ida" : "Vuelta"}
                </span>
              )}
              <span className="ml-auto font-semibold text-ink-50">{formatCurrency(m.costo)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};

// Combustible del servicio: los comprobantes asignados mandan; si no hay, vale lo cargado a mano.
// Si lo cargado a mano es casi el doble (o mas) de lo que suman los comprobantes, se avisa para
// auditar. Nunca se suman las dos fuentes.
const FuelOfService = ({ record }) => {
  const location = useLocation();
  const fuel = record.combustible;
  if (!fuel) return null;
  const items = fuel.comprobantes?.items ?? [];

  return (
    <div className="flex flex-col gap-2 sm:col-span-2">
      <InfoRow
        label="Combustible (fuera del total)"
        value={
          fuel.total
            ? `${formatCurrency(fuel.total)} - ${
                fuel.fuente === "COMPROBANTES"
                  ? `${fuel.comprobantes.count} ${fuel.comprobantes.count === 1 ? "comprobante" : "comprobantes"}`
                  : "estimado (a mano, sin comprobantes)"
              }`
            : "-"
        }
      />
      {items.length > 0 && (
        <ul className="flex flex-col gap-1">
          {items.map((c) => (
            <li key={c.id}>
              <Link
                to={`/finanzas/combustible/${c.id}`}
                state={{ backgroundLocation: location }}
                className="flex flex-wrap items-center gap-x-3 rounded-lg bg-line/[0.06] px-3 py-1.5 text-[12px] transition-colors hover:bg-line/10"
              >
                <span className="text-ink-300">{formatRomeDateTime(c.fechaHora)}</span>
                <span className="text-ink-200">{c.metodo}</span>
                <span className="ml-auto font-semibold text-ink-50">{formatCurrency(c.monto)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {fuel.auditar && (
        <div className="rounded-xl bg-warning-500/10 px-3 py-2 text-[12px] text-warning-500">
          A auditar: el combustible cargado a mano ({formatCurrency(fuel.manual)}) es casi el doble o mas de lo
          que suman los comprobantes ({formatCurrency(fuel.comprobantes.total)}). Se usa el de los
          comprobantes; revisa si falta subir alguno o si el valor a mano esta inflado.
        </div>
      )}
    </div>
  );
};

// Estados de un servicio todavia abierto: el chofer mueve el viaje compacto entre estos; lo entrega terminando el viaje.
const OPEN_STATUSES = ["IN_SOSPESO", "IN_CONSEGNA", "RITIRATO"];
// Se puede reprogramar desde el formulario un servicio abierto y comun (sin viaje compacto ni traspaso entre choferes).
const canReprogramar = (record) => OPEN_STATUSES.includes(record.estado) && !record.compactado && !record.relevo && !record.origen;
const STATUS_LABEL = Object.fromEntries(RECORD_STATUS_OPTIONS.map((opt) => [opt.value, opt.label]));

const OPERATIONAL_FIELDS = [
  "estado",
  "horasDia",
  "horasNoche",
  "tiempoEspera",
  "comentarios",
  "kilometrosReales",
];

// Solo OWNER/ADMIN pueden tocar estos campos; el backend ya lo restringe igual
// (SELF_EDITABLE_FIELDS en record.service.js), esto es solo para no mandarlos si es CHOFER.
// Ya no estan en el formulario de la oficina, asi que no se mandan.
const SIN_USO_EN_OFICINA = ["horasDia", "horasNoche", "tiempoEspera", "comentarios", "kilometrosReales", "ciudad"];
const OWNER_FIELDS = [
  "codigo",
  "clientId",
  "driverId",
  "vehicleId",
  "aplicativo",
  "shipment",
  "orderNumero",
  "tipoPedido",
  "mercePesoKg",
  "merceDimensiones",
  "merceBultos",
  "extrasPiazzaZona",
  "stops",
  "descripcion",
  "ciudad",
  "pais",
  "kilometros",
  "precioKm",
  "costoHotel",
  "costoOtros",
  "pagoRecibido",
  "clienteConfirmado",
  "aortic",
];

const toFormState = (record) => ({
  estado: record.estado ?? "",
  // Datos de la reprogramacion (solo se usan si el estado pasa a Reprogramado, ver ReprogramacionPanel).
  reprog: emptyReprog(),
  // Km recorridos al anular (solo se usan si el estado pasa a Anulado, ver AnularPanel).
  anular: emptyAnular(),
  horasDia: record.horasDia ?? "",
  horasNoche: record.horasNoche ?? "",
  tiempoEspera: record.tiempoEspera ?? "",
  comentarios: record.comentarios ?? "",
  kilometrosReales: record.kilometrosReales ?? "",
  codigo: record.codigo ?? "",
  clientId: record.client?.id ?? "",
  driverId: record.driver?.id ?? "",
  // Traspaso: otro chofer termino el servicio (ver Record.servicioOrigenId en el backend).
  otroChoferTermino: Boolean(record.relevo),
  choferRelevoId: record.relevo?.driverId ?? "",
  traspasoLugar: record.relevo?.lugar ?? "",
  cambioFurgon: Boolean(record.vehiculoFinal),
  vehiculoFinalId: record.vehiculoFinal?.id ?? "",
  vehicleId: record.vehicle?.id ?? "",
  salida: {
    direccion: record.salida?.direccion ?? "",
    lat: record.salida?.lat ?? null,
    lng: record.salida?.lng ?? null,
  },
  pasaPorBrennero: Boolean(record.pasaPorBrennero),
  pasaPorFrejus: Boolean(record.pasaPorFrejus),
  aplicativo: record.aplicativo ?? "",
  shipment: record.shipment ?? "",
  orderNumero: record.orderNumero ?? "",
  tipoPedido: record.tipoPedido ?? "",
  mercePesoKg: record.mercePesoKg ?? "",
  merceDimensiones: record.merceDimensiones ?? "",
  merceBultos: record.merceBultos ?? "",
  extrasPiazzaZona: record.extrasPiazzaZona ?? "",
  stops: record.stops?.length
    ? record.stops.map((s) => ({ direccion: s.direccion, cap: "", lat: null, lng: null }))
    : [{ direccion: "", cap: "", lat: null, lng: null }],
  descripcion: record.descripcion ?? "",
  aortic: Boolean(record.aortic),
  ciudad: record.ciudad ?? "",
  pais: record.pais ?? "",
  // Las tres fechas van en hora de pared de Roma (el backend las interpreta asi): lo que escribe la
  // oficina es lo que se guarda. No entran en OWNER_FIELDS: se mandan solo si cambiaron (y "" en
  // fechaRetiro significa "borrar"), ver handleSave.
  eta: toRomeDateTimeInputValue(record.eta),
  fechaRetiro: toRomeDateTimeInputValue(record.fechaRetiro),
  retiroPaqueteAt: toRomeDateTimeInputValue(record.retiroPaqueteAt),
  kilometros: record.kilometros ?? "",
  precioKm: record.precioKm ?? "",
  costoHotel: record.costoHotel ?? "",
  costoOtros: record.costoOtros ?? "",
  pagoRecibido: record.pagoRecibido ?? "",
  clienteConfirmado: record.clienteConfirmado ?? false,
});

// En un giro el titulo de la salida dice a que hora hay que estar alli (la ETA es la de la ultima parada). null en los demas.
const etiquetaSalida = (record) => {
  const hora = horaSalidaGiro(record);
  return hora ? `Salida · ritiro ore ${hora}` : null;
};

// Cambios de verdad respecto de lo guardado: escribir algo y dejarlo como estaba no cuenta (un 68 guardado es igual a un "68" escrito).
const comoTexto = (_, valor) => (typeof valor === "number" ? String(valor) : valor);
const hayCambiosEnFormulario = (form, record) => JSON.stringify(form, comoTexto) !== JSON.stringify(toFormState(record), comoTexto);

// A que lista volver segun el tipo de servicio (tambien usado tras eliminar uno).
const backToSection = (record) =>
  record.spedizzione === "DHL" || record.spedizzione === "AB_SERVICE"
    ? "/records/dhl-ab-service"
    : record.spedizzione === "EXTRAS_STEFANIA"
      ? "/records/extras-stefania"
      : "/records/extras-piazza";

const TrashIcon = (props) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M4 7h16" />
    <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    <path d="M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13" />
    <path d="M10 11v6M14 11v6" />
  </svg>
);

// Mismos componentes de "total" que ya calcula el backend (ver computeTotals en
// record.service.js): costoCombustible y pagoRecibido quedan fuera a proposito - el
// pedido puntual de este texto es poder ver/pasar rapido cuanto cuesta el servicio
// SIN combustible (costo operativo real), no el total facturado.
const COST_BREAKDOWN_FIELDS = [
  ["areaC", "Area C"],
  ["costoEspera", "Cobro por espera"],
  ["costoTraforoFrejusBrennero", "Traforo Frejus/Brennero"],
  ["peajes", "Peajes"],
  ["vignetta", "Vignetta"],
  ["costoHotel", "Hotel"],
  ["costoOtros", "Otros"],
];

// DHL, DHL Roma y AB Service: los km que manda el cliente son de ida (se cuentan x2 y se pagan a la tarifa de DHL).
const isDhlAb = (record) => record.spedizzione === "DHL" || record.spedizzione === "AB_SERVICE";

// Peajes del servicio: los mancatos asignados si hay (mandan), si no lo cargado a mano. Nunca la suma de ambos.
const peajesText = (record) => {
  const d = record.peajesDetalle;
  if (!record.peajes) return "-";
  // Respaldo: el chofer no subio los mancatos de algun sentido y se estimo con los peajes por donde paso (ver peajesEstimados.service.js del backend).
  const estimado = d?.estimado?.total > 0 ? ` · incluye ${formatCurrency(d.estimado.total)} estimado` : "";
  if (d?.fuente === "ESTIMADO") return `≈ ${formatCurrency(record.peajes)} (estimado, falta subir los peajes)`;
  if (d?.fuente !== "MANCATOS") return `${formatCurrency(record.peajes)}${estimado}`;
  const n = d.mancatos.count;
  const manual = d.manual > 0 ? ` · a mano ${formatCurrency(d.manual)} (no cuenta)` : "";
  return `${formatCurrency(record.peajes)} · ${n} ${n === 1 ? "mancato" : "mancatos"}${manual}${estimado}`;
};

const buildCostText = (record) => {
  const lines = [
    `Costos del servicio ${record.codigo}`,
    `${record.client?.nombre ?? "Sin cliente"} - ${record.destinazione}`,
    formatDateTime(record.fechaRetiro ?? record.eta),
    "",
  ];

  if (record.kilometros != null && record.precioKm != null) {
    lines.push(`Km (${record.kilometros} x ${formatCurrency(record.precioKm)}/km): ${formatCurrency(record.totalKm)}`);
  }
  COST_BREAKDOWN_FIELDS.forEach(([field, label]) => {
    if (record[field]) lines.push(`${label}: ${formatCurrency(record[field])}`);
  });

  lines.push("", `TOTAL sin combustible: ${formatCurrency(record.total)}`);
  lines.push("", `Combustible (no incluido en el total): ${formatCurrency(record.costoCombustible)}`);
  lines.push(`Monto recibido: ${formatCurrency(record.pagoRecibido)}`);

  return lines.join("\n");
};

const CopyIcon = (props) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <rect x="9" y="9" width="12" height="12" rx="2" />
    <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
  </svg>
);

const PencilIcon = (props) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

const CLASES_FORMULARIO_CORTO =
  "text-[13px] leading-tight [&_.glass-input]:text-[13px] [&_.glass-input]:!px-3 [&_.glass-input]:!py-1.5 [&_form]:!mt-3 [&_form]:!gap-2.5 [&_form_.grid]:!gap-2.5 [&_form_label>span]:!mb-0.5 [&_form_label>span]:!text-[12px] [&_h2]:!text-[15px] [&_.glass-surface]:!p-4";

// idFijo: el servicio elegido cuando se muestra dentro del panel dividido de Registros (sin ruta propia).
export const RecordDetailPage = ({ idFijo }) => {
  const params = useParams();
  const id = idFijo ?? params.id;
  const location = useLocation();
  const { user } = useAuth();
  const isChofer = user?.cargo === "CHOFER";
  const isPrivileged = user?.cargo === "OWNER" || user?.cargo === "ADMIN";
  const { refresh: refreshRecords } = useDataRefresh("records");

  const [record, setRecord] = useState(null);
  const [files, setFiles] = useState([]);
  const [form, setForm] = useState(null);
  const [loadError, setLoadError] = useState("");

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [imprimirAbierto, setImprimirAbierto] = useState(false);
  const [pasarAbierto, setPasarAbierto] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [drivers, setDrivers] = useState(null);
  const [vehicles, setVehicles] = useState(null);
  const [clients, setClients] = useState(null);

  const [isEditing, setIsEditing] = useState(false);
  // Oficina: pestana abierta, "servicio" (el formulario) o "detalle" (resumen, costos y archivos).
  // En el celular la oficina ve lo mismo que en el panel de la computadora: el formulario corto, sin pestanas.
  const panelDividido = useContext(EmbebidoContext) != null;
  const esCelular = useEsCelular();
  const vistaCorta = panelDividido || (esCelular && isPrivileged);
  const [vista, setVista] = useState("servicio");
  // Km de la ruta que dibuja el mapa del recorrido: { id, km }.
  const [kmRecorrido, setKmRecorrido] = useState(null);
  // Une los botones de guardar de la cabecera con el formulario.
  const formId = useId();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Cerrar el servicio vuelve a la pantalla desde la que se abrio (Dashboard, Pago a choferes, Mapa, una lista...); la lista de su seccion es solo
  // el respaldo si se abrio directo por la URL.
  // El chofer no tiene listas de Registros: su respaldo es el inicio con "Mis servicios" abierto.
  const fallbackCloseTo = location.state?.from ?? (isChofer ? "/?ver=servicios" : record ? backToSection(record) : "/records/extras-piazza");
  const closeDetail = useCloseOverlay(fallbackCloseTo);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  // Formularios de peaje / carburante abiertos dentro del servicio: "Guardar y salir" guarda los que hayan quedado a medias.
  const submitsRef = useRef(new Map());
  const [exiting, setExiting] = useState(false);
  const [exitError, setExitError] = useState("");
  const [showHours, setShowHours] = useState(false);
  const [showReprog, setShowReprog] = useState(false);
  const [reprogSaving, setReprogSaving] = useState(false);
  const [reprogErr, setReprogErr] = useState("");
  const [reprogDone, setReprogDone] = useState(null);
  // Anular con los km que el chofer ya hizo (ver AnularModal): al guardar con estado Anulado, o desde el aviso de un servicio ya anulado.
  const [showAnular, setShowAnular] = useState(false);
  const [anularEditar, setAnularEditar] = useState(false);
  const [anularSaving, setAnularSaving] = useState(false);
  const [anularErr, setAnularErr] = useState("");

  // El aviso "Cambios guardados" se va solo.
  useEffect(() => {
    if (!saveSuccess || isEditing) return undefined;
    const timer = setTimeout(() => setSaveSuccess(false), 5000);
    return () => clearTimeout(timer);
  }, [saveSuccess, isEditing]);

  // Al pasar de la edicion a la vista del servicio (o al reves) el panel vuelve arriba, no queda a mitad de pagina.
  useEffect(() => {
    document.querySelector("[data-slideover-scroll]")?.scrollTo({ top: 0 });
  }, [isEditing, vista]);

  const editarRef = useRef(false);
  useEffect(() => {
    editarRef.current = Boolean(location.state?.editar);
  }, [location.key, location.state]);

  const load = useCallback(() => {
    setLoadError("");
    setIsEditing(false);
    setShowReprog(false);
    setReprogDone(null);
    Promise.all([getRecordRequest(id), listRecordFilesRequest(id)])
      .then(([recordData, filesData]) => {
        setRecord(recordData);
        setForm(toFormState(recordData));
        setFiles(filesData);
        // Venir del aviso "Servicio reprogramado" (abrir el servicio nuevo para retocarlo): entra directo a editar.
        if (editarRef.current && !isChofer) {
          editarRef.current = false;
          setIsEditing(true);
        }
      })
      .catch((err) => setLoadError(parseApiError(err).message));
  }, [id, isChofer]);

  // Chofer o Milano cambiados desde la tabla con este servicio abierto: se toman los datos nuevos en lo que no se estaba editando
  // (si no, al guardar el formulario volveria el valor anterior).
  useEffect(() => {
    const alCambiar = (e) => {
      if (e.detail !== id || !record) return;
      getRecordRequest(id)
        .then((nuevo) => {
          const antes = toFormState(record);
          const ahora = toFormState(nuevo);
          const sinTocar = (form, campo) => JSON.stringify(form[campo], comoTexto) === JSON.stringify(antes[campo], comoTexto);
          setRecord(nuevo);
          setForm((form) => form && Object.fromEntries(Object.keys(form).map((campo) => [campo, sinTocar(form, campo) ? ahora[campo] : form[campo]])));
        })
        .catch(() => {});
    };
    window.addEventListener(EVENTO_SERVICIO_CAMBIADO, alCambiar);
    return () => window.removeEventListener(EVENTO_SERVICIO_CAMBIADO, alCambiar);
  }, [id, record]);

  // Abierto a pantalla completa desde Registros en tamano de celular y la pantalla pasa a tamano de computadora (se gira el equipo o se
  // agranda la ventana): se cierra esta vista grande y el servicio sigue en el panel de la lista. Con cambios sin guardar se espera a guardarlos.
  const navigate = useNavigate();
  const fueCelular = useRef(esCelular);
  useEffect(() => {
    if (esCelular) {
      fueCelular.current = true;
      return;
    }
    const fondo = location.state?.backgroundLocation;
    if (!fueCelular.current || panelDividido || !isPrivileged || !record || !form || !fondo?.pathname.startsWith("/records")) return;
    if (hayCambiosEnFormulario(form, record) || document.querySelector("[data-sin-guardar]")) return;
    navigate(`${fondo.pathname}${fondo.search}`, { replace: true, state: { ...fondo.state, abrirServicio: record.id } });
  }, [esCelular, panelDividido, isPrivileged, record, form, location.state, navigate]);

  // Al pasar a otro servicio (por ejemplo del original al reprogramado) no queda a la vista el anterior mientras carga el nuevo.
  useEffect(() => {
    setRecord(null);
    setForm(null);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (isChofer) return;
    Promise.all([listUsersRequest(), listVehiclesRequest(), listClientsRequest()])
      .then(([users, vehiclesData, clientsData]) => {
        setDrivers(users.filter((u) => u.estado === "ACTIVO"));
        setVehicles(vehiclesData);
        setClients(clientsData);
      })
      .catch((err) => setLoadError(parseApiError(err).message));
  }, [isChofer]);

  // Lo subido ya esta guardado en el servicio; esto guarda lo que quedo a medias, cierra el servicio y le avisa a "Mis servicios pendientes" (solo a esa lista).
  const handleSaveAndExit = async () => {
    setExiting(true);
    setExitError("");
    for (const submit of submitsRef.current.values()) {
      if (!(await submit())) {
        setExiting(false);
        setExitError("Hay un formulario abierto con datos sin guardar: completalo o cancelalo para salir.");
        return;
      }
    }
    refreshRecords();
    closeDetail();
  };

  const handleChange = (field) => (e) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleCheckboxChange = (field) => (e) =>
    setForm((prev) => ({ ...prev, [field]: e.target.checked }));

  // Datos a guardar segun lo escrito en el formulario. null si falta algo (el aviso ya quedo en saveError).
  const buildSavePayload = () => {
    const HOURS_TOTALS = ["horasDia", "horasNoche", "tiempoEspera"];
    const fieldsToSubmit = isChofer
      ? OPERATIONAL_FIELDS.filter((field) => !HOURS_TOTALS.includes(field))
      : [...OPERATIONAL_FIELDS, ...OWNER_FIELDS].filter((field) => !SIN_USO_EN_OFICINA.includes(field));

    const payload = Object.fromEntries(
      fieldsToSubmit
        .map((field) => [
          field,
          field === "stops" ? form.stops.map(combineStopAddress).filter(Boolean) : form[field],
        ])
        .filter(([, value]) => value !== "" && value !== undefined)
    );

    // Sin destino escrito no se mandan paradas (un servicio puede no tenerlo todavia).
    if (payload.stops && !payload.stops.length) delete payload.stops;

    // Volver a Italia (pais vacio) tiene que mandarse: el filtro de arriba descarta los campos vacios.
    if (!isChofer && form.pais === "" && record.pais) payload.pais = "";
    // Igual con la mercancia: vaciar un campo lo borra.
    if (!isChofer) for (const campo of Object.keys(MERCANCIA_VACIA)) if (form[campo] === "" && record[campo] != null) payload[campo] = "";

    // Servicio de un viaje compacto: los km son los del viaje (no se mandan) y el estado solo si cambio.
    if (record.compactado) {
      delete payload.kilometrosReales;
      if (payload.estado === record.estado) delete payload.estado;
    }

    // Salida: solo si cambio respecto de lo guardado; vacia = vuelve al deposito.
    if (!isChofer) {
      const saved = record.salida;
      const next = form.salida;
      const changed =
        next.direccion.trim() !== (saved?.direccion ?? "") || next.lat !== (saved?.lat ?? null) || next.lng !== (saved?.lng ?? null);
      if (changed) payload.salida = buildSalidaPayload(next) ?? null;
      if (form.pasaPorBrennero !== Boolean(record.pasaPorBrennero)) payload.pasaPorBrennero = form.pasaPorBrennero;
      if (form.pasaPorFrejus !== Boolean(record.pasaPorFrejus)) payload.pasaPorFrejus = form.pasaPorFrejus;
    }

    // Cambio de furgon (el mismo chofer termino con otro furgon): solo si cambio respecto de lo guardado.
    if (!isChofer) {
      if (form.cambioFurgon && !form.vehiculoFinalId) {
        setSaveError("Selecciona el furgon con el que termino el servicio");
        return null;
      }
      const finalWanted = form.cambioFurgon ? form.vehiculoFinalId : null;
      if (finalWanted !== (record.vehiculoFinal?.id ?? null)) payload.vehiculoFinalId = finalWanted;
    }

    // Traspaso: solo si cambio respecto de lo guardado.
    if (!isChofer && !record.origen) {
      if (form.otroChoferTermino && !form.choferRelevoId) {
        setSaveError("Selecciona el chofer que termino el servicio");
        return null;
      }
      const wanted = form.otroChoferTermino ? form.choferRelevoId : null;
      if (wanted !== (record.relevo?.driverId ?? null)) payload.choferRelevoId = wanted;
      // Donde se paso el paquete: con eso se calcula el circuito (y las horas de manejo) de cada chofer.
      const lugar = form.traspasoLugar.trim();
      if (wanted && lugar !== (record.relevo?.lugar ?? "")) payload.traspasoLugar = lugar || null;
    }

    // Fecha retiro: solo la oficina; "" la borra, asi que se manda aunque este vacia (pero
    // solo si cambio, para no disparar re-evaluaciones de mancatos de balde).
    if (!isChofer && form.fechaRetiro !== toRomeDateTimeInputValue(record.fechaRetiro)) {
      payload.fechaRetiro = form.fechaRetiro;
    }
    if (!isChofer && form.retiroPaqueteAt !== toRomeDateTimeInputValue(record.retiroPaqueteAt)) {
      payload.retiroPaqueteAt = form.retiroPaqueteAt;
    }
    // ETA: igual, solo si cambio (reenviarlas sin tocar les borraria los segundos).
    if (!isChofer) {
      for (const field of ["eta"]) {
        if (form[field] && form[field] !== toRomeDateTimeInputValue(record[field])) payload[field] = form[field];
      }
    }
    return payload;
  };

  // Marcar el servicio como Reprogramado abre el panel de reprogramacion: se guarda con la confirmacion de abajo.
  const wantsReprogramar = !isChofer && form?.estado === "RISCHEDULATO" && record?.estado !== "RISCHEDULATO" && record && canReprogramar(record);

  // Marcar el servicio como Anulado abre el panel de km recorridos: se guarda con la confirmacion de abajo.
  const wantsAnular = !isChofer && form?.estado === "ANNULLATO" && record?.estado !== "ANNULLATO" && record && OPEN_STATUSES.includes(record.estado);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaveError("");
    setSaveSuccess(false);

    if (wantsAnular) {
      const invalid = anularError(form.anular);
      if (invalid) {
        setSaveError(invalid);
        return;
      }
      if (!buildSavePayload()) return;
      setAnularEditar(false);
      await handleConfirmAnular(buildAnularBody(form.anular), { inline: true });
      return;
    }

    if (wantsReprogramar) {
      const missing = reprogError(form.reprog, record.kmFacturables);
      if (missing) {
        setSaveError(missing);
        return;
      }
      if (!buildSavePayload()) return;
      setReprogErr("");
      setShowReprog(true);
      return;
    }

    setSaving(true);
    const payload = buildSavePayload();
    if (!payload) {
      setSaving(false);
      return;
    }

    try {
      const updated = await updateRecordRequest(id, payload);
      setRecord(updated);
      setForm(toFormState(updated));
      // Guardado: sale de la edicion y vuelve a la vista de informacion del servicio (con el aviso de que se guardo).
      setIsEditing(false);
      setSaveSuccess(true);
      refreshRecords();
    } catch (err) {
      setSaveError(parseApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  // Confirmada la reprogramacion: primero se guardan los demas cambios del formulario (el servicio nuevo sale ya con ellos) y luego
  // se reprograma. El estado no se manda en el guardado: lo cambia la reprogramacion.
  const handleConfirmReprogramacion = async () => {
    setReprogSaving(true);
    setReprogErr("");
    try {
      // Solo se guarda antes lo que se haya cambiado en el formulario (la reprogramacion ya cambia el estado y los km): asi un
      // servicio que solo se reprograma no espera un guardado completo.
      const initial = toFormState(record);
      const rest = (f) => JSON.stringify({ ...f, estado: null, reprog: null, anular: null });
      if (rest(form) !== rest(initial)) {
        const payload = buildSavePayload();
        if (!payload) return;
        delete payload.estado;
        if (Object.keys(payload).length > 0) await updateRecordRequest(id, payload);
      }
      const result = await reprogramarRecordRequest(id, buildReprogBody(form.reprog));
      setRecord(result.original);
      setForm(toFormState(result.original));
      setIsEditing(false);
      setSaveSuccess(false);
      setReprogDone(result);
      refreshRecords();
    } catch (err) {
      setReprogErr(parseApiError(err).message);
    } finally {
      setReprogSaving(false);
    }
  };

  // Confirmada la anulacion: primero se guardan los demas cambios del formulario y luego se anula con los km. El estado no se manda en el
  // guardado: lo cambia la anulacion.
  const handleConfirmAnular = async ({ kmRecorridos, soloIda = false, nota }, { inline = false } = {}) => {
    setAnularSaving(true);
    setAnularErr("");
    try {
      if (inline || !anularEditar) {
        const initial = toFormState(record);
        const rest = (f) => JSON.stringify({ ...f, estado: null, reprog: null, anular: null });
        if (rest(form) !== rest(initial)) {
          const payload = buildSavePayload();
          if (!payload) return;
          delete payload.estado;
          if (Object.keys(payload).length > 0) await updateRecordRequest(id, payload);
        }
      }
      const guardarKm = record.estado === "RISCHEDULATO" ? anotarKmReprogramadoRequest : anularRecordRequest;
      const updated = await guardarKm(id, { kmRecorridos, soloIda, nota });
      setRecord(updated);
      setForm(toFormState(updated));
      setIsEditing(false);
      setSaveSuccess(false);
      setShowAnular(false);
      refreshRecords();
      load();
    } catch (err) {
      // Desde el formulario el error se ve ahi mismo; desde el dialogo de corregir km, en el dialogo.
      if (inline) setSaveError(parseApiError(err).message);
      else setAnularErr(parseApiError(err).message);
    } finally {
      setAnularSaving(false);
    }
  };

  // Las fotos que quiera el chofer (hay servicios con mas de cinco): se pueden elegir varias a la vez y se suben una por una.
  const handleUpload = (tipo) => async (e) => {
    const picked = [...(e.target.files ?? [])];
    e.target.value = "";
    if (picked.length === 0) return;

    setUploading(true);
    setUploadError("");

    try {
      for (const file of picked) {
        const newFile = await uploadRecordFileRequest(id, file, tipo);
        setFiles((prev) => [newFile, ...prev]);
      }
    } catch (err) {
      setUploadError(parseApiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const handleCancelEdit = () => {
    setForm(toFormState(record));
    setSaveError("");
    setSaveSuccess(false);
    setIsEditing(false);
  };

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteRecordRequest(id);
      refreshRecords();
      closeDetail();
    } catch (err) {
      setDeleteError(parseApiError(err).message);
      setDeleting(false);
    }
  };

  if (loadError) {
    return (
      <SlideOverPanel closeTo={fallbackCloseTo}>
        <Alert>{loadError}</Alert>
      </SlideOverPanel>
    );
  }

  const dropdownsLoaded = isChofer || (drivers && vehicles && clients);

  if (!record || !form || !dropdownsLoaded) {
    return (
      <SlideOverPanel closeTo={fallbackCloseTo}>
        <PageLoader />
      </SlideOverPanel>
    );
  }

  const driverOptions = !isChofer
    ? drivers.map((d) => ({ value: d.id, label: `${d.nombre} ${d.apellido}` }))
    : [];
  const vehicleOptions = !isChofer
    ? vehicles.map((v) => ({ value: v.id, label: `${v.targa} - ${v.modelo}` }))
    : [];

  const backTo = fallbackCloseTo;
  // La oficina ve "Guardar" y "Cancelar" solo cuando hay algo que guardar.
  const cambios = isPrivileged && hayCambiosEnFormulario(form, record);

  return (
    <PanelServicio
      closeTo={backTo}
      // Lo escrito en el formulario, o en un peaje, carburante o espera a medias (data-sin-guardar): se pregunta antes de salir.
      hayCambios={() => hayCambiosEnFormulario(form, record) || Boolean(document.querySelector("[data-sin-guardar]"))}
      izquierda={
        isPrivileged ? (
          <>
            <TextoOrigen texto={record.descripcion} />
            <RecorridoCard record={record} onKm={setKmRecorrido} />
            <HistorialMatriculas historial={record.vehiculoHistorial} />
          </>
        ) : null
      }
    >
    {/* Fuera del panel (celular) se aplican aqui sus medidas compactas; la letra de los campos no se achica porque el iPhone haria zoom. */}
    <div className={`flex flex-col gap-6 ${vistaCorta && !panelDividido ? CLASES_FORMULARIO_CORTO : ""}`}>
      <div>
        <BackLink to={backTo} className="text-[13px] font-medium text-accent-400 hover:text-accent-300">
          &larr; Volver
        </BackLink>
      </div>

      {isPrivileged && (
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
            <h1 className="mr-1 text-[24px] font-semibold text-ink-50">Servicio {record.shipment || record.codigo}</h1>
            <StatusBadge status={record.estado} />
            {record.origenApp && <span className="rounded-full bg-accent-500/15 px-2.5 py-0.5 text-[12px] font-medium text-accent-300">Da {record.origenApp}</span>}
            {record.estado === "CONSEGNATO" && !record.relevo && (!record.origen || record.origen.desde) && (
              <button
                type="button"
                onClick={() => setPasarAbierto(true)}
                className="rounded-full glass-surface-sm px-3 py-1.5 text-[12px] font-medium text-ink-100 hover:bg-line/10"
              >
                Pasar a otro chofer
              </button>
            )}
            {pasarAbierto && (
              <PasarChoferModal
                record={record}
                onDismiss={() => setPasarAbierto(false)}
                onDone={() => {
                  setPasarAbierto(false);
                  load();
                }}
              />
            )}
            <button
              type="button"
              onClick={() => setImprimirAbierto(true)}
              className="rounded-full glass-surface-sm px-3 py-1.5 text-[12px] font-medium text-ink-100 hover:bg-line/10"
            >
              Imprimir
            </button>
            <button
              type="button"
              aria-label="Eliminar servicio"
              title="Eliminar servicio"
              onClick={() => {
                setDeleteError("");
                setShowDeleteConfirm(true);
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full glass-surface-sm text-ink-300 transition-colors hover:bg-danger-500/15 hover:text-danger-500"
            >
              <TrashIcon className="h-[17px] w-[17px]" />
            </button>
            {cambios && (vistaCorta || vista === "servicio") && (
              <div className="ml-auto flex gap-1">
                <Button type="submit" form={formId} loading={saving || anularSaving} className="!h-9 !w-auto !px-3 !py-0 !text-[13px]">
                  Guardar
                </Button>
                {/* En el celular, "Cancelar" es una X para que todo entre en la misma linea y el formulario no se mueva al escribir. */}
                <Button variant="ghost" aria-label="Cancelar" onClick={handleCancelEdit} disabled={saving} className="!h-9 !w-9 !px-0 !py-0 !text-[13px] sm:!w-auto sm:!px-3">
                  <span className="sm:hidden">✕</span>
                  <span className="hidden sm:inline">Cancelar</span>
                </Button>
              </div>
            )}
          </div>
          <p className="mt-1 text-[13px] text-ink-300">
            {record.client?.nombre ?? "Sin cliente"} · {record.destinazione} · creado el {formatRomeDateTime(record.createdAt)}
          </p>
          <div className={vistaCorta ? "hidden" : "mt-3 flex gap-1 border-b border-line/10"} role="tablist">
            {[
              ["servicio", "Servicio"],
              ["detalle", "Detalle y archivos"],
            ].map(([clave, texto]) => (
              <button
                key={clave}
                type="button"
                role="tab"
                aria-selected={vista === clave}
                onClick={() => setVista(clave)}
                className={`-mb-px border-b-2 px-4 py-2 text-[14px] font-semibold transition-colors ${vista === clave ? "border-accent-400 text-ink-50" : "border-transparent text-ink-400 hover:text-ink-100"}`}
              >
                {texto}
              </button>
            ))}
          </div>
        </div>
      )}

      {isChofer && OPEN_STATUSES.includes(record.estado) && ["PENDIENTE", "VEHICULO_PENDIENTE"].includes(record.aceptacionChofer) ? (
        <AceptacionChoferCard
          key={record.id}
          record={record}
          onChanged={(updated) => {
            setRecord(updated);
            setForm(toFormState(updated));
            refreshRecords();
          }}
        />
      ) : (isPrivileged ? vistaCorta || vista === "servicio" : isEditing) ? (
        <>
        {/* La oficina entra directo al formulario (en el panel y en el celular no hay pestana de detalle): los km de un anulado se anotan desde aqui. */}
        {isPrivileged && <ReclamoKmCard record={record} isChofer={isChofer} onChanged={() => {}} />}
        {isPrivileged && record.estado === "RISCHEDULATO" && (
          <ReprogramacionOfService
            record={record}
            isChofer={isChofer}
            onChanged={load}
            onEditKm={() => {
              setAnularErr("");
              setAnularEditar(true);
              setShowAnular(true);
            }}
          />
        )}
        {isPrivileged && (
          <AnuladoOfService
            record={record}
            isChofer={isChofer}
            onEditKm={() => {
              setAnularErr("");
              setAnularEditar(true);
              setShowAnular(true);
            }}
          />
        )}
        <RecordEditForm
          record={record}
          form={form}
          isChofer={isChofer}
          driverOptions={driverOptions}
          vehicleOptions={vehicleOptions}
          clients={clients}
          setClients={setClients}
          saving={saving}
          saveError={saveError}
          saveSuccess={saveSuccess}
          reprogramar={wantsReprogramar}
          anular={wantsAnular}
          anularSaving={anularSaving}
          handleChange={handleChange}
          setField={setField}
          handleCheckboxChange={handleCheckboxChange}
          onSubmit={handleSave}
          onCancel={handleCancelEdit}
          formId={formId}
          sinCambios={isPrivileged && !cambios}
          kmRecorrido={kmRecorrido?.id === record.id ? kmRecorrido.km : null}
        />
        </>
      ) : (
        <RecordSummaryView
          record={record}
          files={files}
          isChofer={isChofer}
          isPrivileged={isPrivileged}
          isMine={isPrivileged && record.driver?.id === user?.id}
          onEdit={() => {
            setSaveSuccess(false);
            setVista("servicio");
            setIsEditing(true);
          }}
          saveSuccess={saveSuccess}
          onDeleteClick={() => {
            setDeleteError("");
            setShowDeleteConfirm(true);
          }}
          uploading={uploading}
          uploadError={uploadError}
          onUpload={handleUpload}
          onOpenHours={() => setShowHours(true)}
          onReload={load}
          onEditAnular={() => {
            setAnularErr("");
            setAnularEditar(true);
            setShowAnular(true);
          }}
          submitsRef={submitsRef}
          exiting={exiting}
          exitError={exitError}
          onSaveAndExit={handleSaveAndExit}
        />
      )}
    </div>

    {showHours && (
      <CerrarServicioModal
        record={record}
        onClose={() => setShowHours(false)}
        onDone={() => {
          load();
          refreshRecords();
        }}
      />
    )}

    <ReprogramacionModal
      open={showReprog || Boolean(reprogDone)}
      record={record}
      value={form.reprog}
      driverOptions={driverOptions}
      vehicleOptions={vehicleOptions}
      loading={reprogSaving}
      error={reprogErr}
      done={reprogDone}
      onConfirm={handleConfirmReprogramacion}
      onCancel={() => setShowReprog(false)}
      onClose={() => {
        setShowReprog(false);
        setReprogDone(null);
      }}
    />

    <AnularModal
      open={showAnular}
      record={record}
      editar={anularEditar}
      loading={anularSaving}
      error={anularErr}
      onConfirm={handleConfirmAnular}
      onCancel={() => setShowAnular(false)}
    />

    {imprimirAbierto && <ImprimirServicios titulo={`Servicio ${record.shipment || record.codigo}`} cargar={async () => [record]} onClose={() => setImprimirAbierto(false)} />}

    <ConfirmModal
      open={showDeleteConfirm}
      title="Eliminar servicio"
      description={`Esta accion no se puede deshacer. Se va a eliminar el servicio ${record.codigo} - ${record.destinazione}.`}
      confirmLabel="Eliminar"
      error={deleteError}
      loading={deleting}
      onConfirm={handleDelete}
      onCancel={() => setShowDeleteConfirm(false)}
    />
    </PanelServicio>
  );
};

const ReenviarAdjunto = ({ recordId, fileId }) => {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const reenviar = async () => {
    setSending(true);
    setError("");
    try {
      await resendBollaRequest(recordId, fileId);
      setSent(true);
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setSending(false);
    }
  };

  if (sent) return <p role="status" className="mt-1 text-[12px] text-success-500">Archivo recibido por la app conectada.</p>;
  return (
    <>
      <button type="button" onClick={reenviar} disabled={sending} className="mt-1 px-2 py-1 text-[12px] text-accent-400 hover:underline disabled:opacity-50">
        {sending ? "Reenviando archivo…" : "Reenviar archivo a la app conectada"}
      </button>
      <Alert>{error}</Alert>
    </>
  );
};

// Vista de solo lectura: resumen del servicio + archivos. Es la vista por defecto al
// abrir un registro - el formulario de edicion (RecordEditForm) es una vista aparte,
// no un bloque que se despliega debajo de esta (ver isEditing en RecordDetailPage).
const RecordSummaryView = ({
  record,
  files,
  isChofer,
  isPrivileged,
  isMine,
  onEdit,
  onDeleteClick,
  uploading,
  uploadError,
  onUpload,
  onOpenHours,
  onReload,
  onEditAnular,
  saveSuccess,
  submitsRef,
  exiting,
  exitError,
  onSaveAndExit,
}) => {
  const [copyCostsFeedback, setCopyCostsFeedback] = useState("");
  const puedeSubir = isChofer && !["ANNULLATO", "RISCHEDULATO"].includes(record.estado);
  const onCopyCosts = () => {
    navigator.clipboard
      .writeText(buildCostText(record))
      .then(() => {
        setCopyCostsFeedback("Copiado");
        setTimeout(() => setCopyCostsFeedback(""), 2000);
      })
      .catch(() => setCopyCostsFeedback("No se pudo copiar"));
  };

  return (
  <>
    {saveSuccess && (
      <div className="mb-4">
        <Alert variant="success">Cambios guardados correctamente.</Alert>
      </div>
    )}
    <GlassCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-[13px] font-medium text-ink-400">{record.codigo}</span>
          {/* Servicio que llego por una app conectada (App Piazza): al cambiar chofer, vehiculo o estado se le avisa solo. */}
          {record.origenApp && (
            <span
              className="ml-2 rounded-full bg-accent-500/15 px-2.5 py-0.5 text-[12px] font-medium text-accent-300"
              title="El cambio de estado, chofer o vehiculo se avisa automaticamente a esa app"
            >
              Da {record.origenApp}
            </span>
          )}
          <h1 className="mt-0.5 text-[22px] font-semibold text-ink-50">{record.destinazione || "Sin destino"}</h1>
          <AplicativoDhl record={record} className="mt-1.5" />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <StatusBadge status={record.estado} />
          {/* El chofer no edita el servicio: sus horas y km se cargan con "Cargar horas" / "Terminar servicio". */}
          {!isChofer && (
            <button
              type="button"
              aria-label="Editar servicio"
              title="Editar servicio"
              onClick={onEdit}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full glass-surface-sm text-ink-300 transition-colors hover:bg-accent-500/15 hover:text-accent-400 focus:outline-none focus-visible:ring-4 focus-visible:ring-accent-500/20"
            >
              <PencilIcon className="h-[16px] w-[16px]" />
            </button>
          )}
          {isPrivileged && (
            <button
              type="button"
              aria-label="Eliminar servicio"
              title="Eliminar servicio"
              onClick={onDeleteClick}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full glass-surface-sm text-ink-300 transition-colors hover:bg-danger-500/15 hover:text-danger-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-danger-500/20"
            >
              <TrashIcon className="h-[17px] w-[17px]" />
            </button>
          )}
        </div>
      </div>

      {record.aortic && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-danger-500/15 px-3 py-1 text-[12px] font-extrabold uppercase tracking-wider text-danger-500">AORTIC · critico</p>
      )}
      <p className="mt-3 text-[15px] text-ink-200">{record.descripcion}</p>
      {isPrivileged && <CambiosDelServicio recordId={record.id} />}
      {isChofer && <PasarDesdeServicio record={record} onReload={onReload} />}

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {record.retiroPaqueteAt && (
          <InfoRow label="Retiro del paquete" value={formatRomeDateTime(record.retiroPaqueteAt)} />
        )}
        <InfoRow
          label={record.retiroPaqueteAt ? "Salida a entregar" : "Salida / retiro"}
          value={record.fechaRetiro ? formatRomeDateTime(record.fechaRetiro) : "Sin cargar"}
        />
        <InfoRow label="ETA" value={formatRomeDateTime(record.eta)} />
        {record.salida?.direccion && <InfoRow label={etiquetaSalida(record) ?? "Salida"} value={record.salida.direccion} />}
        {(record.pasaPorBrennero || record.pasaPorFrejus) && (
          <InfoRow label="Ruta" value={[record.pasaPorBrennero && "Pasa por Brennero", record.pasaPorFrejus && "Pasa por Frejus"].filter(Boolean).join(" y ")} />
        )}
        <InfoRow
          label="Vehiculo"
          value={record.vehicle?.targa === "SIN-ASIGNAR" ? "Se registra al aceptar" : `${record.vehicle?.targa ?? "-"} - ${record.vehicle?.modelo ?? ""}`}
        />
        {record.vehiculoFinal && (
          <InfoRow
            label="Cambio de furgon"
            value={`Termino con ${record.vehiculoFinal.targa}${record.vehiculoFinal.modelo ? ` - ${record.vehiculoFinal.modelo}` : ""}`}
          />
        )}
        <InfoRow label="Cliente" value={record.client?.nombre} />
        {record.ciudad && <InfoRow label="Ciudad" value={record.ciudad} />}
        {record.pais && record.pais !== "IT" && <InfoRow label="Pais" value={nombrePais(record.pais)} />}
        {record.extrasPiazzaZona && (
          <InfoRow label="Zona" value={ZONA_LABELS[record.extrasPiazzaZona]} />
        )}
        {record.shipment && <InfoRow label="Shipment" value={record.shipment} />}
        {record.orderNumero && <InfoRow label="Order" value={record.orderNumero} />}
        {record.tipoPedido && <InfoRow label="Tipo" value={record.tipoPedido} />}
        <InfoRow
          label="Chofer"
          value={`${record.driver?.nombre ?? ""} ${record.driver?.apellido ?? ""}`}
        />
        {!isChofer && record.ruta?.duracionMin != null && (
          <InfoRow
            label="Ruta estimada"
            value={`${record.ruta.distanciaKm.toFixed(1)} km - ${Math.round(record.ruta.duracionMin)} min`}
          />
        )}
      </div>

      <TraspasoOfService record={record} isChofer={isChofer} />
      <CierreSolicitadoCard record={record} isChofer={isChofer} onChanged={onReload} />
      <ReclamoKmCard record={record} isChofer={isChofer} onChanged={onReload} />
      <ReprogramacionOfService record={record} isChofer={isChofer} onChanged={onReload} onEditKm={onEditAnular} />
      <AnuladoOfService
        record={record}
        isChofer={isChofer}
        onEditKm={onEditAnular}
      />

      <MancatosOfService mancatos={record.mancatos} />

      <div className="mt-6 border-t border-line/10 pt-6">
        <h3 className="mb-3 text-[13px] font-medium uppercase tracking-wide text-ink-400">
          Kilometraje
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <InfoRow
            label={isDhlAb(record) ? "Km del cliente (ida) / facturables" : "Km planificados"}
            value={
              (isDhlAb(record) ? `${record.kilometros ?? "-"} → x2 = ${record.kmFacturables ?? "-"}` : (record.kilometros ?? "-")) +
              // El chofer ve solo los km planificados y su resultado; el viaje y el circuito son de la oficina.
              (isChofer
                ? ""
                : record.compactado?.km
                  ? ` (viaje: ${record.compactado.km.planificado})`
                  : record.circuito?.km
                    ? ` (circuito: ${record.circuito.km})`
                    : "")
            }
          />
          {!isChofer && (
            <InfoRow
              label={(record.compactado?.km ? "Km reales (de este servicio)" : "Km reales") + (isDhlAb(record) ? " (ida y vuelta)" : "")}
              value={
                record.compactado?.km?.real != null
                  ? `${record.kilometrosReales ?? "-"} (viaje: ${record.compactado.km.real})`
                  : (record.kilometrosReales ?? "-")
              }
            />
          )}
          {!isChofer && (
            <InfoRow
              label="Diferencia"
              value={
                record.diferenciaKm != null
                  ? `${record.diferenciaKm > 0 ? "+" : ""}${record.diferenciaKm} km`
                  : "-"
              }
              tone={
                record.diferenciaKm > 0 ? "amber" : record.diferenciaKm < 0 ? "blue" : undefined
              }
            />
          )}
        </div>
      </div>

      {/* El circuito (km con vuelta al lugar de espera) lo ve la oficina; el chofer ve los km planificados contados. */}
      {!isChofer && <CircuitoDetalle circuito={record.circuito} recordId={record.id} recorridoEstado={record.recorridoEstado} className="mt-4 rounded-xl bg-line/[0.05] px-4 py-3" />}

      {/* Km a pagar al chofer: la oficina los fija si lo que hizo no coincide con el circuito. Solo servicios trabajados. */}
      {!isChofer && (record.estado !== "RISCHEDULATO" || record.reprogramado) && (record.estado !== "ANNULLATO" || record.anulado) && (
        <KmPagoPanel record={record} onChanged={onReload} className="mt-4 rounded-xl bg-line/[0.05] px-4 py-3" />
      )}

      <ViajeCompactoCard record={record} isChofer={isChofer} onChanged={onReload} />

      <JornadaOfService record={record} isChofer={isChofer || isMine} onOpenHours={onOpenHours} submitsRef={puedeSubir ? submitsRef : undefined} onReload={onReload} />

      <FaltantesCard record={record} onReload={onReload} submitsRef={puedeSubir ? submitsRef : undefined} />

      {!isChofer && (
        <div className="mt-6 border-t border-line/10 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[13px] font-medium uppercase tracking-wide text-ink-400">
              Detalle economico
            </h3>
            <button
              type="button"
              onClick={onCopyCosts}
              className="flex items-center gap-1.5 rounded-full glass-surface-sm px-3 py-1.5 text-[12px] font-medium text-ink-200 transition-colors hover:bg-line/10"
            >
              <CopyIcon className="h-[14px] w-[14px]" />
              {copyCostsFeedback || "Copiar costos"}
            </button>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <InfoRow label="Precio/km" value={record.precioKm ?? "-"} />
            <InfoRow label="Km x precio" value={record.totalKm != null ? formatCurrency(record.totalKm) : "-"} />
            {record.areaC ? <InfoRow label="Area C" value={formatCurrency(record.areaC)} /> : null}
            {record.costoEspera ? <InfoRow label="Cobro por espera" value={formatCurrency(record.costoEspera)} /> : null}
            {record.costoTraforoFrejusBrennero ? <InfoRow label="Traforo Frejus/Brennero" value={formatCurrency(record.costoTraforoFrejusBrennero)} /> : null}
            <InfoRow label="Peajes" value={peajesText(record)} />
            {record.vignetta ? <InfoRow label="Vignetta" value={formatCurrency(record.vignetta)} /> : null}
            <InfoRow label="Hotel" value={record.costoHotel ? formatCurrency(record.costoHotel) : "-"} />
            <InfoRow label="Otros" value={record.costoOtros ? formatCurrency(record.costoOtros) : "-"} />
            <InfoRow
              label="Total sin combustible"
              value={record.total != null ? formatCurrency(record.total) : "-"}
            />
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-line/10 pt-4 sm:grid-cols-3">
            <FuelOfService record={record} />
            <InfoRow label="Monto recibido" value={record.pagoRecibido ? formatCurrency(record.pagoRecibido) : "-"} />
            <InfoRow
              label={`Esperado (${record.kmFacturables ?? 0} km x ${record.precioKm ?? "-"})`}
              value={record.facturacion?.esperado ? formatCurrency(record.facturacion.esperado) : "-"}
            />
            {record.facturacion?.diferencia != null && (
              <InfoRow
                label="Recibido menos esperado"
                value={`${record.facturacion.diferencia > 0 ? "+" : ""}${formatCurrency(record.facturacion.diferencia)}`}
                tone={Math.abs(record.facturacion.diferencia) < 0.5 ? undefined : record.facturacion.diferencia < 0 ? "amber" : "blue"}
              />
            )}
          </div>
        </div>
      )}
    </GlassCard>

    {puedeSubir && (
      <div className="mt-4">
        <SubirDocumentosServicio record={record} submitsRef={submitsRef} onSaved={onReload} />
      </div>
    )}

    <GlassCard className={puedeSubir ? "mt-4" : undefined}>
      <h2 className="text-[17px] font-medium text-ink-50">Archivos</h2>
      <p className="mt-1 text-[13px] text-ink-300">
        {isChofer
          ? "Sube las fotos del retiro y de la entrega: todas las que hagan falta."
          : "Documentos y comprobantes cargados para este registro."}
      </p>

      <Alert>{uploadError}</Alert>

      {isChofer &&
        [
          { tipo: "BOLLA", titulo: "Bollas de retiro", camara: "Tomar foto del retiro" },
          { tipo: "FOTO_ENTREGA", titulo: "Bollas de entrega", camara: "Tomar foto de entrega" },
        ].map(({ tipo, titulo, camara }) => (
          <div key={tipo} className="mt-4">
            <h3 className="text-[14px] font-semibold text-ink-50">
              {titulo} <span className="font-normal text-ink-400">({files.filter((f) => f.tipoArchivo === tipo).length})</span>
            </h3>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <CameraPickButton
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl glass-input px-4 py-3 text-[14px] font-medium text-ink-50 hover:bg-line/10"
                label={camara}
                onChange={onUpload(tipo)}
                contexto={{ recordId: record.id, tipo, subir: true }}
                disabled={uploading}
              />
              <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl glass-input px-4 py-3 text-[14px] font-medium text-ink-50 hover:bg-line/10">
                {uploading ? <Spinner /> : "Elegir fotos o archivos"}
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  multiple
                  className="hidden"
                  onChange={onUpload(tipo)}
                  disabled={uploading}
                />
              </label>
            </div>
          </div>
        ))}

      <p className="mt-2 text-[12px] text-ink-400">
        Las fotos de comprobante se borran solas pasados 3 meses desde que se suben.
      </p>

      <ul className="mt-4 flex flex-col gap-2">
        {files.length === 0 && (
          <li className="text-[14px] text-ink-400">Todavia no hay archivos cargados.</li>
        )}
        {files.map((file) => (
          <li key={file.id}>
            <a
              href={file.archivoUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-xl glass-surface-sm px-4 py-3 text-[14px] text-ink-50 hover:bg-line/10"
            >
              <span>{TIPO_ARCHIVO_LABELS[file.tipoArchivo] ?? file.tipoArchivo}</span>
              <span className="text-[12px] text-ink-400">{formatDateTime(file.createdAt)}</span>
            </a>
            {record.origenApp && (file.puedeReenviar ?? file.esFotoBolla) && (
              <ReenviarAdjunto recordId={record.id} fileId={file.id} />
            )}
          </li>
        ))}
      </ul>
    </GlassCard>

    {puedeSubir && (
      <div className="mt-4 flex flex-col gap-2">
        <Alert>{exitError}</Alert>
        <Button className="w-full" loading={exiting} onClick={onSaveAndExit}>
          Guardar y salir
        </Button>
        <p className="text-center text-[12px] text-ink-400">Todo lo que subiste queda guardado en este servicio.</p>
      </div>
    )}
  </>
  );
};

// Vista de edicion, aparte de RecordSummaryView (ver comentario ahi) - se muestra en
// vez del resumen mientras isEditing es true, nunca junto a el.
const RecordEditForm = ({
  record,
  form,
  isChofer,
  driverOptions,
  vehicleOptions,
  clients,
  setClients,
  saving,
  saveError,
  saveSuccess,
  reprogramar,
  anular,
  anularSaving,
  handleChange,
  setField,
  handleCheckboxChange,
  onSubmit,
  onCancel,
  formId,
  sinCambios,
  kmRecorrido,
}) => {
  const isDhlAb = record.spedizzione === "DHL" || record.spedizzione === "AB_SERVICE";
  // Al escribir o pegar la descripcion se detecta AORTIC, el Shipment y el Order (solo se rellenan los campos vacios o los que puso esta
  // misma deteccion: nunca se pisa lo escrito a mano).
  const autoRef = useRef({ shipment: "", orderNumero: "" });
  const detectado = analizarDescripcion(form.descripcion, record.spedizzione);
  const handleDescripcion = (e) => {
    const value = e.target.value;
    const det = analizarDescripcion(value, record.spedizzione);
    const auto = autocompletarCampos(form, autoRef.current, det);
    Object.assign(autoRef.current, auto);
    setField("descripcion", value);
    Object.entries(auto).forEach(([campo, valor]) => setField(campo, valor));
    setField("aortic", det.aortic);
  };
  // Extras Stefania es el unico tipo sin Zona (Extras Piazza y DHL/AB Service si la
  // usan, ver ZONA_OPTIONS mas abajo - DHL empezo a operar tambien en Roma).
  const isExtrasStefania = record.spedizzione === "EXTRAS_STEFANIA";

  // Mismo criterio que NewDhlAbServiceRecordPage.jsx: el Aplicativo se acota a la zona
  // elegida (MILANO_1..18 o ROMA_1..10), y cambiar de zona limpia un aplicativo que ya
  // no corresponde.
  const aplicativoOptions = APLICATIVO_OPTIONS.filter((opt) =>
    opt.value.startsWith(`${form.extrasPiazzaZona}_`)
  );
  const handleChangeZona = (zona) => {
    setField("extrasPiazzaZona", zona);
    if (form.aplicativo && !form.aplicativo.startsWith(`${zona}_`)) setField("aplicativo", "");
  };

  // En el panel dividido de Registros (y en el celular de la oficina), un servicio que aun esta en suspenso solo muestra lo que tienen todos los servicios (zona, estado, codigo, order,
  // shipment, cliente, tipo, ETA) y el chofer; lo demas aparece cuando el chofer avanza (o con "Ver todos los campos").
  const esCelular = useEsCelular();
  const enPanel = useContext(EmbebidoContext) != null || (esCelular && !isChofer);
  const [verTodo, setVerTodo] = useState(false);
  // Km del mapa (ruta de salida a la entrega) contra el Km escrito: si el mapa marca mas, se avisa en rojo.
  // DHL y AB Service: el cliente marca solo los km de IDA (salida + paradas), asi que se compara con la ruta de ida. Extras Piazza: el circuito se cierra
  // (el chofer vuelve a su lugar de espera), asi que se compara con el circuito completo, ida y vuelta.
  const kmSoloIda = record.spedizzione === "DHL" || record.spedizzione === "AB_SERVICE";
  const kmMapa = Number(kmSoloIda ? record.ruta?.distanciaKm : (kmRecorrido ?? record.circuito?.km ?? record.ruta?.distanciaKm));
  const kmSugerido = kmMapa > 0 ? kmMapa.toFixed(1).replace(/\.0$/, "") : null;
  const kmEscrito = Number(form.kilometros);
  const kmDeMasEnMapa = enPanel && kmEscrito > 0 && Number.isFinite(kmMapa) && kmMapa - kmEscrito > 0.5;
  const basico = enPanel && !isChofer && record.estado === "IN_SOSPESO" && !verTodo;
  const filaEntera = enPanel && esCelular ? "order-last col-span-2" : "";

  return (
    <GlassCard>
      <h2 className="text-[17px] font-medium text-ink-50">
        {isChofer ? "Cargar datos de mi viaje" : "Editar servicio"}
      </h2>
      <p className={enPanel ? "hidden" : "mt-1 text-[13px] text-ink-300"}>
        {isChofer
          ? record.compactado
            ? "Estado y comentarios del servicio. Tus horas y los km del viaje se cargan con el boton Cargar horas."
            : "Kilometros reales y comentarios del servicio. Tus horas se cargan con el boton Cargar horas."
          : "Modifica cualquier dato del servicio, incluidos los planificados y economicos."}
      </p>

      <form id={formId} className="mt-6 flex flex-col gap-5" onSubmit={onSubmit}>
        {saveSuccess && <Alert variant="success">Cambios guardados correctamente.</Alert>}
        <Alert>{saveError}</Alert>

        {isChofer && record.compactado && !OPEN_STATUSES.includes(record.estado) ? (
          <p className="text-[13px] text-ink-300">
            Estado: <b className="text-ink-50">{STATUS_LABEL[record.estado] ?? record.estado}</b>. Los servicios de un
            viaje se entregan todos juntos al terminar el viaje.
          </p>
        ) : (
          <div className={enPanel && !isChofer ? "grid grid-cols-2 items-start gap-2.5" : undefined}>
            <SearchableSelect
              id="estado"
              label="Estado"
              placeholder="Escribe para buscar un estado"
              options={
                isChofer && record.compactado
                  ? RECORD_STATUS_OPTIONS.filter((opt) => OPEN_STATUSES.includes(opt.value))
                  : RECORD_STATUS_OPTIONS
              }
              maxSuggestions={RECORD_STATUS_OPTIONS.length}
              value={form.estado}
              onChange={(v) => setField("estado", v)}
            />
            {enPanel && !isChofer && (
              <ClientAutocomplete
                id="clientId"
                label="Cliente"
                clients={clients}
                value={form.clientId}
                onChange={(clientId) => setField("clientId", clientId)}
                onClientCreated={(client) => setClients((prev) => [...prev, client])}
              />
            )}
            {isChofer && record.compactado && (
              <p className="mt-1.5 text-[12px] text-ink-400">
                Cambia el estado de todo el viaje. Para entregarlo usa «Terminar viaje».
              </p>
            )}
          </div>
        )}

        {reprogramar && (
          <ReprogramacionPanel
            record={record}
            value={form.reprog}
            onChange={(v) => setField("reprog", v)}
            driverOptions={driverOptions}
            vehicleOptions={vehicleOptions}
            disabled={saving}
          />
        )}

        {anular && <AnularPanel record={record} value={form.anular} onChange={(v) => setField("anular", v)} disabled={saving || anularSaving} />}

        {!isChofer && (
          <>
            {/* Dos columnas tambien en el celular cuando es el formulario corto. */}
            <div className={`grid gap-5 ${enPanel ? "grid-cols-2 items-start" : "grid-cols-1 sm:grid-cols-2"}`}>
              <TextField
                id="codigo"
                label="Codigo"
                value={form.codigo}
                onChange={handleChange("codigo")}
              />
              {!enPanel && (
                <ClientAutocomplete
                  id="clientId"
                  label="Cliente"
                  clients={clients}
                  value={form.clientId}
                  onChange={(clientId) => setField("clientId", clientId)}
                  onClientCreated={(client) => setClients((prev) => [...prev, client])}
                />
              )}
              <div className="flex flex-col gap-3">
                <SearchableSelect
                  id="driverId"
                  label="Chofer"
                  placeholder="Escribe para buscar un chofer"
                  options={driverOptions}
                  value={form.driverId}
                  onChange={(v) => setField("driverId", v)}
                />
                {record.spedizzione === "DHL" && (
                  <SearchableSelect
                    id="aplicativo"
                    label={form.extrasPiazzaZona === "ROMA" ? "Roma" : "Milano"}
                    placeholder="Escribe el numero"
                    options={aplicativoOptions}
                    value={form.aplicativo}
                    onChange={(v) => setField("aplicativo", v)}
                  />
                )}
                {record.origen ? (
                  <p className="text-[12px] text-ink-400">
                    Servicio recibido de{" "}
                    {record.origen.chofer ? `${record.origen.chofer.nombre} ${record.origen.chofer.apellido}` : "otro chofer"}{" "}
                    (continuacion de {record.origen.codigo}).
                  </p>
                ) : (
                  <>
                    <label className={enPanel ? "hidden" : "flex w-fit items-center gap-2 text-[14px] text-ink-200"}>
                      <input
                        type="checkbox"
                        checked={form.otroChoferTermino}
                        onChange={(e) => {
                          setField("otroChoferTermino", e.target.checked);
                          if (!e.target.checked) setField("choferRelevoId", "");
                        }}
                        className="h-4 w-4 rounded border-line/20 bg-transparent accent-accent-500"
                      />
                      ¿Otro chofer termino el servicio?
                    </label>
                    {form.otroChoferTermino && (
                      <div>
                        <SearchableSelect
                          id="choferRelevoId"
                          label="Chofer que termino el servicio"
                          placeholder="Escribe para buscar un chofer"
                          options={driverOptions.filter((o) => o.value !== form.driverId)}
                          value={form.choferRelevoId}
                          onChange={(v) => setField("choferRelevoId", v)}
                        />
                        <p className="mt-1.5 text-[12px] text-ink-400">
                          Al guardar, a ese chofer le llega un aviso con el lugar donde recoger el paquete.
                        </p>
                        <div className="mt-3">
                          <TextField
                            id="traspasoLugar"
                            label="Lugar del traspaso"
                            placeholder="Ciudad o direccion donde se paso el paquete (ej: Firenze)"
                            value={form.traspasoLugar}
                            onChange={handleChange("traspasoLugar")}
                          />
                          <p className="mt-1.5 text-[12px] text-ink-400">
                            Con el lugar se calcula el circuito de cada chofer desde la base de su zona. Sin el, ninguno
                            de los dos tiene km para el pago.
                          </p>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
              <div className={basico ? "hidden" : "flex flex-col gap-2"}>
                <SearchableSelect
                  id="vehicleId"
                  label="Matricula (solo para corregir)"
                  placeholder="La pone el chofer al aceptar"
                  options={vehicleOptions}
                  value={form.vehicleId}
                  onChange={(v) => setField("vehicleId", v)}
                />
                <label className={enPanel ? "hidden" : "flex w-fit items-center gap-2 text-[14px] text-ink-200"}>
                  <input
                    type="checkbox"
                    checked={form.cambioFurgon}
                    onChange={(e) => {
                      setField("cambioFurgon", e.target.checked);
                      if (!e.target.checked) setField("vehiculoFinalId", "");
                    }}
                    className="h-4 w-4 rounded border-line/20 bg-transparent accent-accent-500"
                  />
                  ¿Cambio de furgon para terminar el servicio?
                </label>
                {form.cambioFurgon && (
                  <div>
                    <SearchableSelect
                      id="vehiculoFinalId"
                      label="Furgon con el que termino el servicio"
                      placeholder="Escribe para buscar un vehiculo"
                      options={vehicleOptions.filter((o) => o.value !== form.vehicleId)}
                      value={form.vehiculoFinalId}
                      onChange={(v) => setField("vehiculoFinalId", v)}
                    />
                    <p className="mt-1.5 text-[12px] text-ink-400">
                      Queda registrado con que furgon se termino. El chofer y el pago no cambian, y los peajes y el combustible de los
                      dos furgones se asignan a este servicio.
                    </p>
                  </div>
                )}
              </div>
              {!isExtrasStefania && (
                <SearchableSelect
                  id="extrasPiazzaZona"
                  label="Zona"
                  placeholder="Escribe para buscar una zona"
                  options={ZONA_OPTIONS}
                  value={form.extrasPiazzaZona}
                  onChange={handleChangeZona}
                />
              )}
              {(record.spedizzione === "DHL" || record.spedizzione === "AB_SERVICE") && (
                <>
                  <TextField id="shipment" label="Shipment" value={form.shipment} onChange={handleChange("shipment")} />
                  <TextField id="orderNumero" label="Order" value={form.orderNumero} onChange={handleChange("orderNumero")} />
                  <SearchableSelect
                    id="tipoPedido"
                    label="Tipo"
                    placeholder="ASAP o SCHEDULED"
                    options={TIPO_PEDIDO_OPTIONS}
                    value={form.tipoPedido}
                    onChange={(v) => setField("tipoPedido", v)}
                  />
                </>
              )}
              {!isChofer && !basico && (
                <Select id="pais" label="Pais (si no es Italia)" options={paisOptions("es")} value={form.pais} onChange={handleChange("pais")} />
              )}
              <div className={basico ? "hidden" : filaEntera}>
                <TextField
                  id="fechaRetiro"
                  label="Fecha retiro"
                  type="datetime-local"
                  value={form.fechaRetiro}
                  onChange={handleChange("fechaRetiro")}
                />
                <p className={enPanel ? "hidden" : "mt-1.5 text-[12px] text-ink-400"}>
                  Cuando sale el chofer a trabajar: de ahi cuentan sus horas y el dia del servicio. Si el paquete se retira antes y se
                  entrega dias despues, pon aqui la hora en que sale a entregar.
                </p>
              </div>
              <div className={filaEntera}>
                <TextField
                  id="eta"
                  label="ETA"
                  type="datetime-local"
                  value={form.eta}
                  onChange={handleChange("eta")}
                />
              </div>
              {enPanel && (
                <div className={kmDeMasEnMapa ? "[&_input]:!border-danger-500" : undefined}>
                  {kmDeMasEnMapa && (
                    <p className="mb-1 text-[12px] font-medium leading-snug text-danger-500">
                      El mapa marca {kmSugerido} km {kmSoloIda ? "de ida" : "con la vuelta"}, {(kmMapa - kmEscrito).toFixed(1).replace(/\.0$/, "")} km mas de lo escrito.
                    </p>
                  )}
                  <TextField
                    id="kilometros"
                    label={
                      kmSugerido ? (
                        <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                          <span>{kmSoloIda ? "Km (solo ida)" : "Km"}</span>
                          <span className="text-accent-400">Km sugeridos = {kmSugerido}</span>
                        </span>
                      ) : kmSoloIda ? (
                        "Km (solo ida)"
                      ) : (
                        "Km (ida y vuelta)"
                      )
                    }
                    type="number" step="0.1" min="0" value={form.kilometros} onChange={handleChange("kilometros")} />
                </div>
              )}
            </div>

            <FechasAviso
              fechas={form}
              original={{
                eta: toRomeDateTimeInputValue(record.eta),
              }}
            />

            <StopListEditor
              stops={form.stops}
              desglosado={enPanel}
              onChange={(stops) => setField("stops", stops)}
              salida={form.salida}
              onSalidaChange={(salida) => setField("salida", salida)}
              pais={form.pais}
              pasaPorBrennero={form.pasaPorBrennero}
              onPasaPorBrenneroChange={(value) => setField("pasaPorBrennero", value)}
              pasaPorFrejus={form.pasaPorFrejus}
              onPasaPorFrejusChange={(value) => setField("pasaPorFrejus", value)}
              sugerencias={destinoSugerencias(record.spedizzione, record.extrasPiazzaZona)}
              salidaSugerencias={SALIDA_SUGERENCIAS}
              salidaLabel={etiquetaSalida(record) ?? (record.spedizzione === "EXTRAS_STEFANIA" ? "Salida (lugar de espera inicial)" : undefined)}
              salidaPorDefecto={salidaPorDefectoLabel(record.spedizzione, record.extrasPiazzaZona)}
              disabled={saving}
            />

            {basico ? (
              <button
                type="button"
                onClick={() => setVerTodo(true)}
                className="self-start text-[13px] font-medium text-accent-400 hover:underline"
              >
                Ver todos los campos
              </button>
            ) : (
              <>
            <MercanciaFields form={form} onChange={setField} disabled={saving} />

            {/* En el panel dividido ya se ve el "Texto de origen": no se repite como Descripcion. */}
            {!enPanel && (
              <>
            <Textarea
              id="descripcion"
              label="Descripcion"
              value={form.descripcion}
              onChange={handleDescripcion}
            />
            <AvisosDescripcion detectado={detectado} />
              </>
            )}
              </>
            )}
          </>
        )}

        {!isChofer && record.compactado && (
          <div className="rounded-xl bg-accent-500/10 px-4 py-3 text-[13px] text-ink-200">
            <b className="text-accent-300">Km reales del viaje compacto.</b>{" "}
            {record.kilometrosReales != null ? `Este servicio: ${record.kilometrosReales} km (viaje: ${record.compactado.km?.real ?? "-"} km). ` : ""}
            Los km se reparten entre los servicios del viaje: usa «Ajustar reparto de km» en la tarjeta del viaje.
          </div>
        )}

        {isChofer && !record.compactado && (
          <TextField
            id="kilometrosReales"
            label={
              isDhlAb
                ? `Kilometros reales, ida y vuelta${record.kmFacturables ? ` (planificado: ${record.kilometros} x2 = ${record.kmFacturables} km)` : ""}`
                : `Kilometros reales${record.kilometros != null ? ` (planificado: ${record.kilometros} km)` : ""}`
            }
            type="number"
            step="0.1"
            min="0"
            placeholder="Kilometros recorridos"
            value={form.kilometrosReales}
            onChange={handleChange("kilometrosReales")}
          />
        )}

        {isChofer && (
          <Textarea
            id="comentarios"
            label="Comentarios"
            placeholder="Notas sobre el servicio..."
            value={form.comentarios}
            onChange={handleChange("comentarios")}
          />
        )}

        {!isChofer && !enPanel && (
          <div className="border-t border-line/10 pt-5">
            <h3 className="mb-4 text-[13px] font-medium uppercase tracking-wide text-ink-400">
              Datos economicos
            </h3>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <TextField
                id="kilometros"
                label={isDhlAb ? "Km del cliente (solo ida, se cuentan x2)" : "Kilometros planificados"}
                type="number"
                step="0.1"
                min="0"
                value={form.kilometros}
                onChange={handleChange("kilometros")}
              />
              <TextField
                id="precioKm"
                label="Precio por km"
                type="number"
                step="0.01"
                min="0"
                value={form.precioKm}
                onChange={handleChange("precioKm")}
              />
              <TextField
                id="pagoRecibido"
                label="Monto recibido"
                type="number"
                step="0.01"
                min="0"
                placeholder="Lo que efectivamente se cobro (columna MONTO en Sheets)"
                value={form.pagoRecibido}
                onChange={handleChange("pagoRecibido")}
              />
              <TextField
                id="costoHotel"
                label="Costo de hotel"
                type="number"
                step="0.01"
                min="0"
                value={form.costoHotel}
                onChange={handleChange("costoHotel")}
              />
              <TextField
                id="costoOtros"
                label="Otros"
                type="number"
                step="0.01"
                min="0"
                placeholder="Viaticos, etc."
                value={form.costoOtros}
                onChange={handleChange("costoOtros")}
              />
            </div>

            <label className="mt-5 flex w-fit items-center gap-2 text-[14px] text-ink-200">
              <input
                type="checkbox"
                checked={form.clienteConfirmado}
                onChange={handleCheckboxChange("clienteConfirmado")}
                className="h-4 w-4 rounded border-line/20 bg-transparent accent-accent-500"
              />
              Cliente confirmado
            </label>
          </div>
        )}

        {!isChofer && <FotosServicio recordId={record.id} />}

        {!sinCambios && (
          <div className={`flex flex-wrap gap-3 ${enPanel ? "[&>button]:!w-auto [&>button]:!px-5" : ""}`}>
            <Button type="submit" loading={saving || anularSaving} className="sm:w-auto sm:px-8">
              Guardar cambios
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={onCancel}
              disabled={saving}
              className="sm:w-auto sm:px-8"
            >
              Cancelar
            </Button>
          </div>
        )}
      </form>
    </GlassCard>
  );
};

const TONE_CLASSES = {
  amber: "text-status-rischedulato",
  blue: "text-accent-300",
};

const InfoRow = ({ label, value, tone }) => (
  <div className="glass-surface-sm rounded-xl px-4 py-3">
    <span className="block text-[12px] uppercase tracking-wide text-ink-400">{label}</span>
    <span className={`mt-0.5 block text-[15px] ${TONE_CLASSES[tone] ?? "text-ink-50"}`}>
      {value || "-"}
    </span>
  </div>
);
