import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { parseApiError } from "../../lib/api";
import { fotoRecuperada, olvidarRecuperada } from "../../lib/fotoRecuperada";
import { formatDateTime } from "../../lib/format";
import { posicionActual } from "../../lib/posicionActual";
import { confirmarRetiroRequest } from "../../lib/records.api";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { CameraPickButton } from "../ui/CameraPickButton";
import { SheetModal } from "../ui/SheetModal";
import { CameraIcon } from "../ui/icons";
import { AplicativoDhl } from "../records/AplicativoDhl";

// Retiro del paquete: el texto del servicio tal como lo cargo la oficina y la foto de la bolla, sin la cual no se confirma.
export const RetiroModal = ({ record, onDismiss, onDone }) => {
  const [file, setFile] = useState(() => fotoRecuperada(record.id, "BOLLA"));
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // Con el GPS de respaldo autorizado, la posicion se pide al abrir para no hacer esperar al confirmar.
  const { user } = useAuth();
  const comparte = Boolean(user?.gpsRespaldoPermitido);
  const posicion = useRef(null);

  useEffect(() => {
    if (comparte) posicion.current = posicionActual();
  }, [comparte]);

  useEffect(() => {
    if (!file) return undefined;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const elegir = (e) => {
    const nueva = e.target.files?.[0];
    e.target.value = "";
    if (!nueva) return;
    setError("");
    setFile(nueva);
  };

  const confirmar = async () => {
    setSaving(true);
    setError("");
    try {
      // Como mucho 3 segundos de espera: el retiro no depende de la posicion.
      const donde = await Promise.race([posicion.current, new Promise((r) => setTimeout(r, 3000, null))]);
      await confirmarRetiroRequest(record.id, file, donde);
      olvidarRecuperada(record.id, "BOLLA");
      onDone();
    } catch (err) {
      setError(parseApiError(err).message);
      setSaving(false);
    }
  };

  return (
    <SheetModal open nested title="Retiro del paquete" onDismiss={onDismiss}>
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-[17px] font-semibold text-ink-50">{record.shipment || record.codigo}</p>
          <AplicativoDhl record={record} />
          <p className="text-[14px] text-ink-100">{record.destinazione}</p>
          <p className="text-[12px] text-ink-400">Entrega: {formatDateTime(record.eta)}</p>
        </div>

        <p className="whitespace-pre-line break-words rounded-2xl bg-line/[0.06] px-4 py-3 text-[14px] text-ink-100">{record.descripcion || "Sin descripción."}</p>

        {preview && <img src={preview} alt="Foto de la bolla de retiro" className="max-h-72 w-full rounded-2xl bg-line/[0.06] object-contain" />}

        <Alert>{error}</Alert>

        <div className="grid grid-cols-2 gap-3">
          <CameraPickButton
            className="flex cursor-pointer items-center justify-center gap-2 rounded-full border border-line/25 px-3 py-3 text-center text-[14px] font-semibold text-ink-50 transition hover:bg-line/10"
            onChange={elegir}
            disabled={saving}
            contexto={{ recordId: record.id, tipo: "BOLLA" }}
          >
            <CameraIcon className="h-5 w-5 shrink-0" />
            {file ? "Repetir foto" : "Foto de la bolla"}
          </CameraPickButton>
          <Button className="!w-full px-3" disabled={!file} loading={saving} onClick={() => void confirmar()}>
            Confirmar retiro
          </Button>
        </div>
        <label className="cursor-pointer self-start text-[13px] font-medium text-accent-400 hover:text-accent-300">
          Elegir de la galería
          <input type="file" accept="image/*" className="hidden" onChange={elegir} disabled={saving} />
        </label>
        {!file && <p className="text-[12px] text-ink-400">La foto de la bolla es obligatoria para confirmar el retiro.</p>}
      </div>
    </SheetModal>
  );
};
