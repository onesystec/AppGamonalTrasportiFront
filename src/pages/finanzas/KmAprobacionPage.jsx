import clsx from "clsx";
import { useCallback, useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { PageLoader } from "../../components/ui/PageLoader";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { parseApiError } from "../../lib/api";
import { formatRomeDateTime, toRomeDateTimeInputValue } from "../../lib/format";
import { aprobarKmRequest, listKmReclamosRequest, rechazarKmRequest } from "../../lib/kmReclamo.api";

const FILTERS = [
  { value: "PENDIENTES", label: "Pendientes" },
  { value: "RESUELTOS", label: "Resueltos" },
];
const CAMPO = "w-full min-w-0 rounded-lg border border-line/20 bg-transparent px-2.5 py-2 text-[14px] text-ink-50 outline-none focus:border-accent-500/60";
const ETIQUETA = "flex min-w-0 flex-col gap-1 text-[12px] text-ink-300";

const km = (valor) => (valor == null ? "—" : `${Math.round(valor * 10) / 10} km`);
const hora = (valor) =>
  valor ? new Date(valor).toLocaleTimeString("es-ES", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" }) : "—";
const dia = (valor) => new Date(valor).toLocaleDateString("es-ES", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit" });

// Avisos para decidir: pide bastante mas de lo que marca el GPS, o mas que el servicio entero.
const alertas = (item) => {
  const pide = item.declarado?.km;
  if (pide == null) return [];
  const lista = [];
  if (item.gpsKm > 0 && pide > item.gpsKm * 1.15) lista.push(`Pide un ${Math.round((pide / item.gpsKm - 1) * 100)} % más que el GPS`);
  if (item.kmServicio > 0 && pide > item.kmServicio) lista.push("Pide más que el servicio completo");
  return lista;
};

const Dato = ({ etiqueta, valor, destacado = false }) => (
  <div className="min-w-0 rounded-lg bg-line/[0.06] px-3 py-2">
    <p className="text-[11px] uppercase tracking-wide text-ink-400">{etiqueta}</p>
    <p className={clsx("truncate tabular-nums", destacado ? "text-[18px] font-semibold text-ink-50" : "text-[15px] text-ink-100")}>{valor}</p>
  </div>
);

const Tarjeta = ({ item, onResuelto }) => {
  const d = item.declarado;
  // null = cerrado; "corregir" | "rechazar".
  const [modo, setModo] = useState(null);
  const [form, setForm] = useState({ km: "", espera: "", salida: "", fin: "", motivo: "" });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const set = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  const abrir = (cual) => {
    setError("");
    setForm({
      km: d?.km != null ? String(d.km) : "",
      espera: d?.esperaHoras ? String(d.esperaHoras) : "",
      salida: d?.salida ? toRomeDateTimeInputValue(d.salida) : "",
      fin: d?.fin ? toRomeDateTimeInputValue(d.fin) : "",
      motivo: "",
    });
    setModo(cual);
  };

  const enviar = async (accion, pedido) => {
    setBusy(accion);
    setError("");
    try {
      await pedido();
      onResuelto(item.id);
    } catch (err) {
      setError(parseApiError(err).message);
      setBusy("");
    }
  };

  const corregido = () => ({
    km: form.km === "" ? undefined : Number(form.km),
    esperaHoras: Number(form.espera) || 0,
    // La hora solo se manda si se cambio: asi no cuenta como ajuste por los segundos.
    salida: form.salida && form.salida !== (d?.salida ? toRomeDateTimeInputValue(d.salida) : "") ? form.salida : undefined,
    fin: form.fin && form.fin !== (d?.fin ? toRomeDateTimeInputValue(d.fin) : "") ? form.fin : undefined,
    motivo: form.motivo.trim() || undefined,
  });

  const resuelto = item.estado === "APROBADO" || item.estado === "RECHAZADO";
  const avisos = alertas(item);

  return (
    <div className="rounded-2xl glass-surface-sm p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-ink-50">
            {item.chofer ?? "Sin chofer"} · {item.destinazione}
          </p>
          <p className="text-[13px] text-ink-300">
            <Link to={`/records/${item.id}`} className="font-medium text-accent-400 hover:text-accent-300">
              {item.shipment || item.codigo}
            </Link>{" "}
            · {item.tipo === "ANULADO" ? "Anulado" : "Reprogramado"} · servicio del {dia(item.fechaServicio)}
          </p>
        </div>
        <span
          className={clsx(
            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
            item.estado === "APROBADO" && "bg-success-500/15 text-success-500",
            item.estado === "RECHAZADO" && "bg-danger-500/15 text-danger-500",
            !resuelto && "bg-warning-500/15 text-warning-500"
          )}
        >
          {item.estado === "APROBADO" ? "Aprobado" : item.estado === "RECHAZADO" ? "Rechazado" : item.estado === "POR_APROBAR" ? "Por aprobar" : item.vencido ? "Sin declarar · plazo vencido" : "Sin declarar"}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Dato etiqueta="Pide" valor={km(d?.km)} destacado />
        <Dato etiqueta="GPS" valor={km(item.gpsKm)} />
        <Dato etiqueta="Mapa" valor={km(item.mapaKm)} />
        <Dato etiqueta="Servicio completo" valor={km(item.kmServicio)} />
      </div>

      {d && (
        <p className="mt-2 text-[13px] text-ink-200">
          Salida {hora(d.salida)} · Fin {hora(d.fin)} · Espera {d.esperaHoras || 0} h{d.hasta ? ` · Llegó hasta ${d.hasta}` : ""}
          {d.nota ? ` · “${d.nota}”` : ""}
        </p>
      )}
      {!d && !resuelto && item.plazoAt && (
        <p className="mt-2 text-[13px] text-ink-300">
          {item.vencido ? "El chofer no declaró a tiempo: puedes cargar los km o descartarlo." : `El chofer puede declarar hasta el ${formatRomeDateTime(item.plazoAt)}.`}
        </p>
      )}
      {avisos.map((aviso) => (
        <p key={aviso} className="mt-1.5 text-[13px] font-medium text-danger-500">
          {aviso}
        </p>
      ))}
      {item.resolucion && resuelto && (
        <p className="mt-2 text-[13px] text-ink-300">
          {item.estado === "APROBADO" ? `Se aprobaron ${km(item.resolucion.km)}` : "No se pagan km"}
          {item.resolucion.motivo ? `: ${item.resolucion.motivo}` : ""} · {formatRomeDateTime(item.resolucion.at)}
        </p>
      )}

      {modo === "corregir" && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <label className={ETIQUETA}>
            Km
            <input className={CAMPO} type="number" inputMode="decimal" min="0" step="0.1" value={form.km} onChange={set("km")} />
          </label>
          <label className={ETIQUETA}>
            Horas de espera
            <input className={CAMPO} type="number" inputMode="decimal" min="0" step="0.25" value={form.espera} onChange={set("espera")} />
          </label>
          <label className={ETIQUETA}>
            Salida
            <input className={CAMPO} type="datetime-local" value={form.salida} onChange={set("salida")} />
          </label>
          <label className={ETIQUETA}>
            Fin
            <input className={CAMPO} type="datetime-local" value={form.fin} onChange={set("fin")} />
          </label>
        </div>
      )}
      {modo && (
        <label className={clsx(ETIQUETA, "mt-2")}>
          {modo === "rechazar" ? "Motivo del rechazo (lo ve el chofer)" : d ? "Motivo del ajuste (lo ve el chofer)" : "Nota (opcional)"}
          <input className={CAMPO} value={form.motivo} maxLength={300} onChange={set("motivo")} />
        </label>
      )}

      {item.propio && !resuelto && <p className="mt-2 text-[12px] text-ink-400">Tus propios km los revisa otra persona, salvo que seas Admin.</p>}
      <Alert>{error}</Alert>

      {item.estado !== "APROBADO" && (
        <div className="mt-3 flex flex-wrap gap-2">
          {modo === null && (
            <>
              {item.estado === "POR_APROBAR" && (
                <Button className="!w-auto px-5 !py-2" loading={busy === "aprobar"} disabled={Boolean(busy)} onClick={() => void enviar("aprobar", () => aprobarKmRequest(item.id, {}))}>
                  Aprobar
                </Button>
              )}
              <Button variant="ghost" className="!w-auto px-5 !py-2" disabled={Boolean(busy)} onClick={() => abrir("corregir")}>
                {d ? "Corregir y aprobar" : "Cargar km"}
              </Button>
              {item.estado !== "RECHAZADO" && (
                <Button variant="ghost" className="!w-auto px-5 !py-2" disabled={Boolean(busy)} onClick={() => abrir("rechazar")}>
                  {d ? "Rechazar" : "Descartar"}
                </Button>
              )}
            </>
          )}
          {modo === "corregir" && (
            <Button
              className="!w-auto px-5 !py-2"
              loading={busy === "corregir"}
              disabled={form.km === "" || (Boolean(d) && !form.motivo.trim())}
              onClick={() => void enviar("corregir", () => aprobarKmRequest(item.id, corregido()))}
            >
              Guardar y aprobar
            </Button>
          )}
          {modo === "rechazar" && (
            <Button
              variant="danger"
              className="!w-auto px-5 !py-2"
              loading={busy === "rechazar"}
              disabled={form.motivo.trim().length < 3}
              onClick={() => void enviar("rechazar", () => rechazarKmRequest(item.id, form.motivo.trim()))}
            >
              Confirmar rechazo
            </Button>
          )}
          {modo !== null && (
            <Button variant="ghost" className="!w-auto px-5 !py-2" disabled={Boolean(busy)} onClick={() => setModo(null)}>
              Volver
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

// Km que reclaman los choferes por servicios anulados o reprogramados: no cuentan para el pago ni las horas hasta aprobarlos aca.
export const KmAprobacionPage = () => {
  const { refreshKmCount } = useOutletContext() ?? {};
  const [estado, setEstado] = useState("PENDIENTES");
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setItems(null);
    listKmReclamosRequest(estado)
      .then((data) => {
        if (!cancelled) {
          setItems(data);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) setError(parseApiError(err).message);
      });
    return () => {
      cancelled = true;
    };
  }, [estado]);

  const handleResuelto = useCallback(
    (id) => {
      setItems((prev) => prev?.filter((item) => item.id !== id) ?? prev);
      refreshKmCount?.();
    },
    [refreshKmCount]
  );

  // Primero lo que espera una decision.
  const ordenados = items && estado === "PENDIENTES" ? [...items].sort((a, b) => Number(b.estado === "POR_APROBAR") - Number(a.estado === "POR_APROBAR")) : items;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-[14px] text-ink-300">
          Km de servicios anulados o reprogramados. No suman al pago ni a las horas hasta que los apruebes; al aprobar entran juntos los km, la jornada y la espera.
        </p>
        <SegmentedControl options={FILTERS} value={estado} onChange={setEstado} />
      </div>

      <Alert>{error}</Alert>
      {!items && !error && <PageLoader />}
      {ordenados && ordenados.length === 0 && (
        <p className="px-1 py-6 text-[14px] text-ink-400">{estado === "PENDIENTES" ? "No hay km esperando revisión." : "Todavía no hay km resueltos."}</p>
      )}
      {ordenados?.map((item) => (
        <Tarjeta key={`${item.id}-${item.estado}`} item={item} onResuelto={handleResuelto} />
      ))}
    </div>
  );
};
