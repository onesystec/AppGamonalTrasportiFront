import { useEffect, useState } from "react";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { SearchableSelect } from "../ui/SearchableSelect";
import { TextField } from "../ui/TextField";
import { RECORD_STATUS_OPTIONS, ZONA_OPTIONS } from "../../lib/constants";
import { parseApiError } from "../../lib/api";
import { listClientsRequest } from "../../lib/clients.api";
import { listRecordsByMonthRequest } from "../../lib/records.api";
import { listUsersRequest } from "../../lib/users.api";
import { listVehiclesRequest } from "../../lib/vehicles.api";
import { ImprimirServicios } from "./ImprimirServicios";

const SECCION_OPTIONS = [
  { value: "EXTRA_PIAZZA", label: "Extras Piazza" },
  { value: "DHL", label: "DHL" },
  { value: "AB_SERVICE", label: "AB Service" },
  { value: "EXTRAS_STEFANIA", label: "Extras Stefania" },
];

const hoyIso = () => new Date().toISOString().slice(0, 10);
const primeroDelMes = () => `${hoyIso().slice(0, 8)}01`;
const claveDia = (r) => String(r.fechaServicio ?? "").slice(0, 10);
const INICIAL = { from: "", to: "", driverId: "", clientId: "", vehicleId: "", secciones: [], zonas: [], estados: [] };

// Botones de opciones multiples en una sola fila: ninguno marcado = sin filtro.
const Chips = ({ label, options, values, onToggle }) => (
  <div className="flex flex-wrap items-center gap-1.5">
    <span className="mr-1 text-[12px] font-medium text-ink-300">{label}</span>
    {options.map((o) => {
      const on = values.includes(o.value);
      return (
        <button
          key={o.value}
          type="button"
          aria-pressed={on}
          onClick={() => onToggle(o.value)}
          className={`rounded-full px-2.5 py-1 text-[12px] font-medium transition ${on ? "bg-accent-500 text-white" : "border border-line/25 text-ink-100 hover:bg-line/10"}`}
        >
          {o.label}
        </button>
      );
    })}
  </div>
);

// Exportar: se eligen los filtros (todos opcionales, se pueden marcar varias opciones) y se abre la vista previa, desde donde se imprime,
// se guarda el PDF o se baja el Excel, con solo los servicios o con sus fotos.
export const ExportRecordsModal = ({ open, onClose }) => {
  const [form, setForm] = useState(INICIAL);
  const [drivers, setDrivers] = useState(null);
  const [clients, setClients] = useState(null);
  const [vehicles, setVehicles] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [vista, setVista] = useState(null);

  useEffect(() => {
    if (!open) return;
    setForm({ ...INICIAL, from: primeroDelMes(), to: hoyIso() });
    setError("");
    setVista(null);
    Promise.all([listUsersRequest(), listClientsRequest(), listVehiclesRequest()])
      .then(([u, c, v]) => {
        setDrivers(u.filter((x) => x.cargo === "CHOFER"));
        setClients(c);
        setVehicles(v);
      })
      .catch(() => setLoadError("No se pudieron cargar los filtros. Reintenta."));
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !document.querySelector('[aria-label="Vista previa de impresion"]')) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const set = (campo, valor) => setForm((p) => ({ ...p, [campo]: valor }));
  const alternar = (campo) => (v) => setForm((p) => ({ ...p, [campo]: p[campo].includes(v) ? p[campo].filter((x) => x !== v) : [...p[campo], v] }));

  const cargar = async () => {
    if (!form.from || !form.to || form.from > form.to) throw new Error("Elige las fechas (la de inicio no puede ser posterior a la final).");
    const meses = [];
    let y = Number(form.from.slice(0, 4));
    let m = Number(form.from.slice(5, 7));
    const yf = Number(form.to.slice(0, 4));
    const mf = Number(form.to.slice(5, 7));
    while (y < yf || (y === yf && m <= mf)) {
      meses.push([y, m]);
      m === 12 ? ((m = 1), (y += 1)) : (m += 1);
    }
    if (meses.length > 12) throw new Error("Elige un rango de hasta 12 meses.");
    const todos = (await Promise.all(meses.map(([a, b]) => listRecordsByMonthRequest(a, b)))).flat();
    return todos
      .filter((r) => claveDia(r) >= form.from && claveDia(r) <= form.to)
      .filter((r) => !form.driverId || r.driver?.id === form.driverId)
      .filter((r) => !form.clientId || r.client?.id === form.clientId)
      .filter((r) => !form.vehicleId || r.vehicle?.id === form.vehicleId)
      .filter((r) => !form.secciones.length || form.secciones.includes(r.spedizzione))
      .filter((r) => !form.zonas.length || form.zonas.includes(r.extrasPiazzaZona))
      .filter((r) => !form.estados.length || form.estados.includes(r.estado))
      .sort((a, b) => claveDia(a).localeCompare(claveDia(b)) || new Date(a.eta ?? 0) - new Date(b.eta ?? 0));
  };

  const abrirVista = () => {
    setError("");
    if (!form.from || !form.to || form.from > form.to) {
      setError("Elige las fechas (la de inicio no puede ser posterior a la final).");
      return;
    }
    setVista({ titulo: `${form.from.split("-").reverse().join("/")} a ${form.to.split("-").reverse().join("/")}`, cargar: () => cargar().catch((err) => Promise.reject(err.response ? err : { message: err.message })) });
  };

  const loaded = drivers && clients && vehicles;
  const driverOptions = (drivers ?? []).map((d) => ({ value: d.id, label: `${d.nombre} ${d.apellido}` }));
  const clientOptions = (clients ?? []).map((c) => ({ value: c.id, label: c.nombre }));
  const vehicleOptions = (vehicles ?? []).map((v) => ({ value: v.id, label: `${v.targa} - ${v.modelo}` }));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <button type="button" aria-label="Cerrar" onClick={onClose} className="absolute inset-0 bg-backdrop backdrop-blur-sm" />
      <div className="glass-surface relative z-10 max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-background p-6">
        <h2 className="text-[17px] font-semibold text-ink-50">Exportar</h2>
        <p className="mt-1 text-[13px] text-ink-300">Elige lo que necesitas (todo es opcional) y mira la vista previa: desde ahi imprimes, guardas el PDF o bajas el Excel.</p>
        <Alert>{loadError}</Alert>
        <Alert>{error}</Alert>

        {!loaded && !loadError ? (
          <p className="mt-6 text-[13px] text-ink-300">Cargando filtros...</p>
        ) : (
          <div className="mt-4 flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <TextField id="export-from" label="Desde" type="date" value={form.from} onChange={(e) => set("from", e.target.value)} />
              <TextField id="export-to" label="Hasta" type="date" value={form.to} onChange={(e) => set("to", e.target.value)} />
              <SearchableSelect id="export-driver" label="Chofer" placeholder="Todos" options={driverOptions} value={form.driverId} onChange={(v) => set("driverId", v)} />
              <SearchableSelect id="export-client" label="Cliente" placeholder="Todos" options={clientOptions} value={form.clientId} onChange={(v) => set("clientId", v)} />
              <SearchableSelect id="export-vehicle" label="Vehiculo" placeholder="Todos" options={vehicleOptions} value={form.vehicleId} onChange={(v) => set("vehicleId", v)} />
            </div>
            <Chips label="Seccion" options={SECCION_OPTIONS} values={form.secciones} onToggle={alternar("secciones")} />
            <Chips label="Zona" options={ZONA_OPTIONS} values={form.zonas} onToggle={alternar("zonas")} />
            <Chips label="Estado" options={RECORD_STATUS_OPTIONS} values={form.estados} onToggle={alternar("estados")} />
            <div className="flex justify-end gap-3">
              <Button type="button" variant="ghost" className="sm:w-auto sm:px-6" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="button" className="sm:w-auto sm:px-6" onClick={abrirVista}>
                Vista previa
              </Button>
            </div>
          </div>
        )}
      </div>
      {vista && <ImprimirServicios titulo={vista.titulo} cargar={vista.cargar} onClose={() => setVista(null)} />}
    </div>
  );
};
