import { useEffect, useState } from "react";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { Textarea } from "../ui/Textarea";
import { Select } from "../ui/Select";
import { TextField } from "../ui/TextField";
import { KM_MODO_OPTIONS } from "./AnularPanel";

// Anular un servicio: la oficina anota los km TOTALES que el chofer ya recorrio antes de la anulacion (0 si no salio). Con km, el
// servicio anulado se factura y se paga por esos km y se puede compactar con otro servicio. `editar` = corregir los km de uno ya anulado.
// Sirve tambien para anotar o corregir los km de un servicio reprogramado.
export const AnularModal = ({ open, record, editar = false, loading, error, onConfirm, onCancel }) => {
  const [km, setKm] = useState("");
  const [nota, setNota] = useState("");
  const [soloIda, setSoloIda] = useState(false);

  const reprog = record?.estado === "RISCHEDULATO";
  const hecho = reprog ? record?.reprogramado : record?.anulado;

  useEffect(() => {
    if (!open) return;
    // Al corregir se vuelve a mostrar lo que se indico (km de ida o totales), no el doble calculado.
    const previo = hecho?.kmIngresados ?? hecho?.kmHechos;
    setKm(previo != null ? String(previo) : "");
    setSoloIda(Boolean(hecho?.soloIda));
    setNota(hecho?.nota ?? "");
  }, [open, record?.id, hecho?.kmHechos, hecho?.kmIngresados, hecho?.soloIda, hecho?.nota]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !loading) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, loading, onCancel]);

  if (!open || !record) return null;

  const planificados = hecho?.kmPlanificados ?? record.kmFacturables ?? null;
  const kmNumber = km.trim() === "" ? 0 : Number(km.replace(",", "."));
  const total = Math.round(kmNumber * (soloIda ? 2 : 1) * 10) / 10;
  // En un reprogramado, 0 solo sirve para quitar km anotados por aqui.
  const faltanKm = reprog && !(total > 0) && !hecho?.anotadoEnOficina;
  const invalid = !Number.isFinite(kmNumber) || kmNumber < 0 || total > 5000;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <button type="button" aria-label="Cerrar" onClick={() => !loading && onCancel()} className="absolute inset-0 bg-backdrop backdrop-blur-sm" />
      <div className="glass-surface relative z-10 max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-background p-6">
        <h2 className="text-[17px] font-semibold text-ink-50">{reprog ? "Km recorridos del servicio reprogramado" : editar ? "Km recorridos del servicio anulado" : "Anular servicio"}</h2>
        <p className="mt-1 text-[13px] text-ink-300">
          {record.codigo}
          {record.destinazione ? ` · ${record.destinazione}` : ""}
        </p>
        <div className="mt-4 flex flex-col gap-4">
          <TextField
            id="anular-km"
            label={reprog ? "Km recorridos antes de reprogramar" : "Km recorridos antes de anular"}
            type="number"
            inputMode="decimal"
            min="0"
            max="5000"
            step="0.1"
            value={km}
            onChange={(e) => setKm(e.target.value)}
            placeholder={reprog ? "Km que hizo el chofer" : "Si no salio, deja vacio"}
          />
          <Select
            id="anular-modo"
            label="Esos km son"
            options={KM_MODO_OPTIONS}
            value={soloIda ? "ida" : "total"}
            onChange={(e) => setSoloIda(e.target.value === "ida")}
          />
          {soloIda && total > 0 && <p className="-mt-2 text-[13px] font-medium text-ink-100">Se facturan y se pagan {total} km (ida y vuelta).</p>}
          <p className="-mt-2 text-[12px] text-ink-400">
            {reprog ? (
              <>
                Se <b>facturan y se pagan</b> en el mes de la fecha del servicio. El estado no cambia.
                {planificados > 0 ? ` El servicio tenia ${planificados} km planificados.` : ""}
              </>
            ) : (
              <>
                Con km, el servicio anulado se <b>factura y se paga</b> por esos km y se puede compactar con otro servicio.
                {planificados > 0 ? ` El servicio tenia ${planificados} km planificados.` : ""} Sin km, si el servicio ya habia empezado, el chofer puede declararlos (48 horas) y los apruebas en Finanzas &gt; Km.
              </>
            )}
          </p>
          <Textarea id="anular-nota" label="Nota (opcional)" value={nota} maxLength={300} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: el cliente cancelo en camino" />
        </div>
        {invalid && <p className="mt-2 text-[13px] text-danger-500">Los km (contando la vuelta) tienen que estar entre 0 y 5000.</p>}
        <Alert>{error}</Alert>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="ghost" className="sm:w-auto sm:px-6" disabled={loading} onClick={onCancel}>
            Volver
          </Button>
          <Button className="sm:w-auto sm:px-6" loading={loading} disabled={invalid || faltanKm} onClick={() => onConfirm({ kmRecorridos: kmNumber, soloIda, nota: nota.trim() || null })}>
            {editar ? "Guardar km" : "Anular servicio"}
          </Button>
        </div>
      </div>
    </div>
  );
};
