import { useEffect, useState } from "react";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { TextField } from "../ui/TextField";
import { parseApiError } from "../../lib/api";
import { getCostosEstimadosRequest, setCostosEstimadosRequest } from "../../lib/finanzas.api";

const FIELDS = [
  { key: "precioBenzinaEur", label: "Benzina (EUR/L)" },
  { key: "precioDieselEur", label: "Diesel (EUR/L)" },
  { key: "areaCEur", label: "Area C pagada (EUR por entrada)" },
];

const toForm = (c) => Object.fromEntries(FIELDS.map((f) => [f.key, String(c[f.key] ?? "")]));

// Importes con los que el Resumen del dashboard ESTIMA dos costos: el combustible (km del servicio x consumo de la categoria de su vehiculo x precio del litro de
// su combustible, benzina o diesel) y el Area C (cada entrada marcada como pagada en Finanzas). Cambiarlos recalcula el Resumen al instante.
export const CostosEstimadosCard = ({ canEdit }) => {
  const [values, setValues] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getCostosEstimadosRequest()
      .then((c) => !cancelled && setValues(toForm(c)))
      .catch((err) => !cancelled && setError(parseApiError(err).message));
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const payload = Object.fromEntries(FIELDS.map((f) => [f.key, Number(String(values[f.key]).trim().replace(",", "."))]));
      if (Object.values(payload).some((v) => !Number.isFinite(v) || v < 0)) throw new Error("Escribe solo numeros (EUR).");
      setValues(toForm(await setCostosEstimadosRequest(payload)));
      setSaved(true);
    } catch (err) {
      setError(err.message && !err.response ? err.message : parseApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="glass-surface rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[16px] font-semibold text-ink-50">Costos estimados</h2>
        <span className="text-[12px] text-ink-400">Con estos importes el Resumen calcula el combustible y el Area C.</span>
      </div>
      <form onSubmit={handleSave} className="mt-3">
        <Alert>{error}</Alert>
        {values && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {FIELDS.map((f) => (
              <TextField
                key={f.key}
                id={`costo-${f.key}`}
                label={f.label}
                inputMode="decimal"
                value={values[f.key]}
                disabled={!canEdit}
                onChange={(e) => {
                  setSaved(false);
                  setValues((prev) => ({ ...prev, [f.key]: e.target.value.replace(/[^\d.,]/g, "") }));
                }}
              />
            ))}
          </div>
        )}
        <p className="mt-2 text-[12px] text-ink-400">
          Combustible: km del servicio x consumo medio de la categoria del vehiculo x precio del litro de su combustible. Un vehiculo sin categoria o sin combustible
          cargado no se estima. Area C: se suma como gasto cuando se marca como pagada en Finanzas.
        </p>
        {canEdit ? (
          <div className="mt-3 flex items-center gap-3">
            <Button type="submit" loading={saving} disabled={!values} className="sm:w-auto sm:px-6">
              Guardar costos
            </Button>
            {saved && <span className="text-[13px] text-success-500">Guardado</span>}
          </div>
        ) : (
          <p className="mt-3 text-[12px] text-ink-400">Solo un Admin puede cambiar estos importes.</p>
        )}
      </form>
    </section>
  );
};
