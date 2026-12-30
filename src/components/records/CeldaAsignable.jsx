import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { parseApiError } from "../../lib/api";
import { avisarServicioCambiado, updateRecordRequest } from "../../lib/records.api";
import { listUsersRequest } from "../../lib/users.api";
import { cargarUltimos, pedirMilano } from "../../lib/milano";
import { CeldaMilano } from "./CeldaMilano";

// Chofer de una fila del Registro, editable ahi mismo: al tocar el valor se abre la lista, se elige y se guarda al instante. Sin chofer se ve en rojo
// (salvo en un servicio anulado). La matricula solo se muestra: la recibe el servicio cuando el chofer lo acepta.
export const SIN_ASIGNAR_TARGA = "SIN-ASIGNAR";
export const vehiculoSinAsignar = (record) => record.vehicle?.targa === SIN_ASIGNAR_TARGA;
export const choferSinAsignar = (record) => record.driver?.nombre === "Sin asignar" && !record.driver?.apellido;
const NO_EDITABLES = ["CONSEGNATO", "ANNULLATO", "RISCHEDULATO"];

// La lista de choferes se pide una vez y se reutiliza un rato (hay muchas filas en pantalla).
let cache = null;
export const cargarChoferes = () => {
  if (cache && Date.now() - cache.at < 60_000) return cache.promise;
  const promise = listUsersRequest().then((users) => users.filter((u) => u.estado === "ACTIVO").sort((a, b) => `${a.nombre} ${a.apellido}`.localeCompare(`${b.nombre} ${b.apellido}`)));
  cache = { at: Date.now(), promise };
  promise.catch(() => {
    cache = null;
  });
  return promise;
};

export const CeldaMatricula = ({ record }) => {
  const sinTarga = vehiculoSinAsignar(record) || !record.vehicle?.targa;
  const esperando = sinTarga && !choferSinAsignar(record) && !["CONSEGNATO", "ANNULLATO", "RISCHEDULATO"].includes(record.estado);
  if (sinTarga) return <span className="block px-2 text-ink-500">{esperando ? "Al aceptar" : "—"}</span>;
  return (
    <span className="block min-w-0 px-2 text-ink-100">
      <span className="block truncate">{record.vehicle.targa}</span>
      <span className="block truncate text-[11px] text-ink-400">{record.vehicle.modelo}</span>
      {record.vehiculoFinal && <span className="block truncate text-[11px] font-medium text-warning-500">Entregó: {record.vehiculoFinal.targa}</span>}
    </span>
  );
};

export const CeldaChofer = ({ record, editable = false, onSaved }) => {
  const sinAsignar = choferSinAsignar(record);
  // Rojo = falta asignarlo. Un servicio anulado no necesita asignacion: no lleva la alerta.
  const alerta = sinAsignar && record.estado !== "ANNULLATO";
  const puedeEditar = editable && !NO_EDITABLES.includes(record.estado);
  const [editando, setEditando] = useState(false);
  const [choferes, setChoferes] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const selectRef = useRef(null);

  useEffect(() => {
    if (!editando) return undefined;
    let cancelado = false;
    // Se pide ya, para que el ultimo Milano del chofer este listo cuando se abra la lista.
    if (record.spedizzione === "DHL") cargarUltimos().catch(() => {});
    cargarChoferes()
      .then((o) => !cancelado && setChoferes(o))
      .catch((err) => {
        if (cancelado) return;
        setError(parseApiError(err).message);
        setEditando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [editando, record.spedizzione]);

  useEffect(() => {
    if (editando && choferes) selectRef.current?.focus();
  }, [editando, choferes]);

  useEffect(() => {
    if (!error) return undefined;
    const t = setTimeout(() => setError(""), 6000);
    return () => clearTimeout(t);
  }, [error]);

  const elegir = async (id) => {
    if (!id) return;
    setGuardando(true);
    setError("");
    try {
      await updateRecordRequest(record.id, { driverId: id });
      avisarServicioCambiado(record.id);
      setEditando(false);
      if (record.spedizzione === "DHL") {
        const chofer = choferes.find((o) => o.id === id);
        pedirMilano(record.id, { id, nombre: chofer ? `${chofer.nombre} ${chofer.apellido}` : "" });
      }
      onSaved?.();
    } catch (err) {
      setError(parseApiError(err).message);
      setEditando(false);
    } finally {
      setGuardando(false);
    }
  };

  const contenido = (
    <>
      <span className="block truncate">{sinAsignar ? "Sin asignar" : `${record.driver?.nombre ?? ""} ${record.driver?.apellido ?? ""}`.trim() || "—"}</span>
      {alerta && <span className="block truncate text-[11px] text-danger-500/80">Falta asignar</span>}
    </>
  );

  const estilo = clsx(
    "block w-full min-w-0 rounded-lg px-2 py-1 text-left",
    alerta ? "border border-danger-500/60 bg-danger-500/10 font-semibold text-danger-500" : sinAsignar ? "text-ink-500" : "text-ink-100"
  );

  return (
    <span className="relative block min-w-0">
      {editando ? (
        <select
          ref={selectRef}
          aria-label="Elegir chofer"
          disabled={!choferes || guardando}
          defaultValue=""
          onChange={(e) => void elegir(e.target.value)}
          onBlur={() => !guardando && setEditando(false)}
          className="w-full rounded-lg border border-accent-500/60 bg-background px-2 py-1.5 text-[12px] text-ink-50"
        >
          {!choferes ? (
            <option value="">Cargando…</option>
          ) : (
            <>
              <option value="" disabled>
                Elige el chofer…
              </option>
              {choferes.map((o) => (
                <option key={o.id} value={o.id} disabled={o.id === record.driver?.id}>
                  {`${o.nombre} ${o.apellido}`}
                </option>
              ))}
            </>
          )}
        </select>
      ) : puedeEditar ? (
        <button
          type="button"
          title={sinAsignar ? "Asignar chofer" : "Cambiar chofer"}
          onClick={() => setEditando(true)}
          className={clsx(estilo, "cursor-pointer transition-colors", alerta ? "hover:bg-danger-500/20" : "hover:bg-line/10")}
        >
          {contenido}
        </button>
      ) : (
        <span className={estilo}>{contenido}</span>
      )}
      <CeldaMilano record={record} sinChofer={sinAsignar} editable={puedeEditar} onSaved={onSaved} />
      {guardando && <span className="absolute right-2 top-1.5 text-[10px] text-ink-400">Guardando…</span>}
      {error && (
        <span role="alert" className="absolute left-0 top-full z-10 mt-1 w-56 rounded-lg bg-danger-500 px-2 py-1 text-[11px] font-medium text-white shadow-lg">
          {error}
        </span>
      )}
    </span>
  );
};
