import { useEffect, useMemo, useState } from "react";
import { horaSalidaGiro } from "../../lib/giro";
import { createPortal } from "react-dom";
import { parseApiError } from "../../lib/api";
import { getContextoVehiculoRequest } from "../../lib/cronologiaVehicular.api";
import { formatDateTime } from "../../lib/format";
import { confirmarVehiculoAsignacionRequest, listVehiculosAsignacionRequest } from "../../lib/records.api";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { GlassCard } from "../ui/GlassCard";
import { SearchableSelect } from "../ui/SearchableSelect";
import { AplicativoDhl } from "./AplicativoDhl";

// La matricula que el chofer declaro al entrar. undefined = todavia cargando, null = no declaro ninguna.
export const useVehiculoActual = (activo = true) => {
  const [actual, setActual] = useState(undefined);
  useEffect(() => {
    if (!activo) return undefined;
    let vivo = true;
    getContextoVehiculoRequest()
      .then((c) => vivo && setActual(c.actual ?? null))
      .catch(() => vivo && setActual(null));
    return () => {
      vivo = false;
    };
  }, [activo]);
  return actual;
};

// Aceptar un servicio: queda con la matricula declarada al entrar, salvo que el chofer elija otra aqui.
export const BotonAceptar = ({ record, actual, onChanged }) => {
  const [open, setOpen] = useState(false);
  const [vehicles, setVehicles] = useState(null);
  const [vehicleId, setVehicleId] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const options = useMemo(() => (vehicles ?? []).map((v) => ({ value: v.id, label: `${v.targa} · ${v.modelo}` })), [vehicles]);

  useEffect(() => {
    if (!open) return undefined;
    let vivo = true;
    setVehicles(null);
    listVehiculosAsignacionRequest(record.id)
      .then((items) => vivo && setVehicles(items))
      .catch((err) => vivo && setError(parseApiError(err).message));
    return () => {
      vivo = false;
    };
  }, [open, record.id]);

  const confirmar = async (idVehiculo) => {
    setSaving(true);
    setError("");
    try {
      onChanged(await confirmarVehiculoAsignacionRequest(record.id, idVehiculo));
      setOpen(false);
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const elegirOtro = () => {
    setError("");
    setVehicleId("");
    setOpen(true);
  };

  return (
    <>
      {!open && <Alert>{error}</Alert>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button className="!w-auto px-6" disabled={actual === undefined} loading={!open && saving} onClick={() => (actual ? void confirmar(actual.id) : elegirOtro())}>
          {actual ? `Aceptar con ${actual.targa}` : "Aceptar servicio"}
        </Button>
        {actual && (
          <button type="button" onClick={elegirOtro} className="text-[13px] font-medium text-accent-400 hover:text-accent-300">
            Voy con otro vehículo
          </button>
        )}
      </div>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-backdrop p-4 backdrop-blur-sm">
            <div role="dialog" aria-modal="true" aria-labelledby="asignacion-vehiculo-titulo" className="glass-surface w-full max-w-md space-y-4 rounded-3xl bg-background p-6">
              <h2 id="asignacion-vehiculo-titulo" className="text-lg font-semibold text-ink-50">
                ¿Con qué vehículo harás el servicio?
              </h2>
              {vehicles === null && !error && <p role="status" className="text-sm text-ink-300">Cargando vehículos…</p>}
              {vehicles?.length === 0 && <p className="text-sm text-ink-300">No hay vehículos disponibles.</p>}
              {options.length > 0 && (
                <SearchableSelect id="asignacion-vehiculo" label="Vehículo" placeholder="Busca por matrícula o modelo" options={options} value={vehicleId} onChange={setVehicleId} maxSuggestions={5} autoFocus selectSingleMatch />
              )}
              <Alert>{error}</Alert>
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="ghost" className="!w-auto" disabled={saving} onClick={() => { setOpen(false); setError(""); }}>
                  Volver sin aceptar
                </Button>
                <Button className="!w-auto" disabled={!vehicleId} loading={saving} onClick={() => confirmar(vehicleId)}>
                  Aceptar con este vehículo
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export const AceptacionChoferCard = ({ record, onChanged }) => {
  const actual = useVehiculoActual();
  return (
    <GlassCard className="space-y-3">
      <h1 className="text-lg font-semibold text-ink-50">{record.shipment || record.codigo}</h1>
      <p className="text-sm text-ink-200">
        {record.destinazione} · ETA {formatDateTime(record.eta)}
      </p>
      {horaSalidaGiro(record) && (
        <p className="text-sm font-semibold text-ink-50">
          Retiro {horaSalidaGiro(record)} · {record.salida?.direccion}
        </p>
      )}
      <AplicativoDhl record={record} />
      <BotonAceptar record={record} actual={actual} onChanged={onChanged} />
    </GlassCard>
  );
};
