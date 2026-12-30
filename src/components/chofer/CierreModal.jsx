import { useEffect, useState } from "react";
import { parseApiError } from "../../lib/api";
import { fotoRecuperada, olvidarRecuperada } from "../../lib/fotoRecuperada";
import { solicitarCierreRequest } from "../../lib/records.api";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { CameraPickButton } from "../ui/CameraPickButton";
import { SheetModal } from "../ui/SheetModal";
import { CameraIcon } from "../ui/icons";

const CAMPO = "w-full rounded-xl border border-line/20 bg-transparent px-3 py-2.5 text-[15px] text-ink-50 outline-none focus:border-accent-500/60";

// El chofer pide reprogramar o anular: carga lo que hizo y el supervisor lo aprueba. Reprogramado: km, horas de espera y nueva fecha y
// hora de entrega. Anulado: km, horas de espera y foto de la entrega al magazzino.
export const CierreModal = ({ record, tipo, onDismiss, onDone }) => {
  const anulado = tipo === "ANULADO";
  const [km, setKm] = useState("");
  const [espera, setEspera] = useState("");
  const [nuevaEta, setNuevaEta] = useState("");
  const [file, setFile] = useState(() => fotoRecuperada(record.id, "DEVOLUCION"));
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) return undefined;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const elegir = (e) => {
    const nueva = e.target.files?.[0];
    e.target.value = "";
    if (nueva) setFile(nueva);
  };

  const listo = km !== "" && Number(km) >= 0 && (anulado ? Boolean(file) : Boolean(nuevaEta));

  const enviar = async () => {
    setSaving(true);
    setError("");
    try {
      await solicitarCierreRequest(record.id, { tipo, kmHechos: Number(km), horasEspera: Number(espera) || 0, nuevaEta: anulado ? null : nuevaEta, file: anulado ? file : null });
      olvidarRecuperada(record.id, "DEVOLUCION");
      onDone();
    } catch (err) {
      setError(parseApiError(err).message);
      setSaving(false);
    }
  };

  return (
    <SheetModal open nested title={anulado ? "Anular servicio" : "Reprogramar servicio"} onDismiss={onDismiss}>
      <div className="flex flex-col gap-4">
        <p className="text-[15px] font-semibold text-ink-50">{record.shipment || record.codigo}</p>
        <label className="flex flex-col gap-1 text-[13px] text-ink-300">
          Km recorridos
          <input className={CAMPO} inputMode="decimal" type="number" min="0" step="0.1" value={km} onChange={(e) => setKm(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-[13px] text-ink-300">
          Horas de espera
          <input className={CAMPO} inputMode="decimal" type="number" min="0" step="0.25" value={espera} onChange={(e) => setEspera(e.target.value)} placeholder="0" />
        </label>
        {!anulado && (
          <label className="flex flex-col gap-1 text-[13px] text-ink-300">
            Nuevo día y hora de entrega
            <input className={CAMPO} type="datetime-local" value={nuevaEta} onChange={(e) => setNuevaEta(e.target.value)} />
          </label>
        )}
        {anulado && (
          <>
            {preview && <img src={preview} alt="Foto de la entrega al magazzino" className="max-h-60 w-full rounded-2xl bg-line/[0.06] object-contain" />}
            <CameraPickButton
              className="flex cursor-pointer items-center justify-center gap-2 rounded-full border border-line/25 px-3 py-3 text-[14px] font-semibold text-ink-50 transition hover:bg-line/10"
              onChange={elegir}
              disabled={saving}
              contexto={{ recordId: record.id, tipo: "DEVOLUCION" }}
            >
              <CameraIcon className="h-5 w-5 shrink-0" />
              {file ? "Repetir foto" : "Foto de la entrega al magazzino"}
            </CameraPickButton>
          </>
        )}
        <Alert>{error}</Alert>
        <p className="text-[12px] text-ink-400">Esto se envía al supervisor para su aprobación; el servicio no cambia hasta entonces.</p>
        <Button disabled={!listo} loading={saving} onClick={() => void enviar()}>
          Enviar al supervisor
        </Button>
      </div>
    </SheetModal>
  );
};
