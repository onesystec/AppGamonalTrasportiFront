import { useEffect, useState } from "react";
import { useT } from "../../i18n/index.jsx";
import { parseApiError } from "../../lib/api";
import { toRomeDateTimeInputValue } from "../../lib/format";
import { fotoRecuperada, olvidarRecuperada } from "../../lib/fotoRecuperada";
import { solicitarCierreRequest } from "../../lib/records.api";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { CameraPickButton } from "../ui/CameraPickButton";
import { SheetModal } from "../ui/SheetModal";
import { CameraIcon } from "../ui/icons";
import { CAMPO, CamposKm, cuerpoKm, kmListo, valoresKm } from "./CamposKm";

// El chofer pide reprogramar o anular: carga lo que hizo y el supervisor lo aprueba. Los km quedan por aprobar aparte. La foto de la
// entrega al magazzino (al anular) es opcional.
export const CierreModal = ({ record, tipo, onDismiss, onDone }) => {
  const t = useT();
  const anulado = tipo === "ANULADO";
  const [valores, setValores] = useState(() => valoresKm(toRomeDateTimeInputValue(record.fechaRetiro ?? record.fechaServicio) || ""));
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

  // Sin haberse movido ni esperado (0 km) no hay jornada que declarar: no se piden las horas.
  const sinRecorrido = valores.km !== "" && Number(valores.km) === 0 && !Number(valores.espera);
  const listo = (sinRecorrido || kmListo(valores)) && (anulado || Boolean(nuevaEta));

  const enviar = async () => {
    setSaving(true);
    setError("");
    try {
      const { km, esperaHoras, salida, fin, hasta, lat, lng } = cuerpoKm(valores);
      await solicitarCierreRequest(record.id, { tipo, kmHechos: km, horasEspera: esperaHoras, salida, fin, hasta, lat, lng, nuevaEta: anulado ? null : nuevaEta, file: anulado ? file : null });
      olvidarRecuperada(record.id, "DEVOLUCION");
      onDone();
    } catch (err) {
      setError(parseApiError(err).message);
      setSaving(false);
    }
  };

  return (
    <SheetModal open nested title={t(anulado ? "km.cancel.title" : "km.reschedule.title")} onDismiss={onDismiss}>
      <div className="flex flex-col gap-4">
        <p className="text-[15px] font-semibold text-ink-50">{record.shipment || record.codigo}</p>
        <CamposKm value={valores} onChange={setValores} />
        {!anulado && (
          <label className="flex flex-col gap-1 text-[13px] text-ink-300">
            {t("km.reschedule.eta")}
            <input className={CAMPO} type="datetime-local" value={nuevaEta} onChange={(e) => setNuevaEta(e.target.value)} />
          </label>
        )}
        {anulado && (
          <>
            {preview && <img src={preview} alt={t("km.cancel.photo")} className="max-h-60 w-full rounded-2xl bg-line/[0.06] object-contain" />}
            <CameraPickButton
              className="flex cursor-pointer items-center justify-center gap-2 rounded-full border border-line/25 px-3 py-3 text-[14px] font-semibold text-ink-50 transition hover:bg-line/10"
              onChange={elegir}
              disabled={saving}
              contexto={{ recordId: record.id, tipo: "DEVOLUCION" }}
            >
              <CameraIcon className="h-5 w-5 shrink-0" />
              {t(file ? "km.cancel.retake" : "km.cancel.photoOptional")}
            </CameraPickButton>
          </>
        )}
        <Alert>{error}</Alert>
        <p className="text-[12px] text-ink-400">{t("km.cancel.note")}</p>
        <Button disabled={!listo} loading={saving} onClick={() => void enviar()}>
          {t("km.cancel.send")}
        </Button>
      </div>
    </SheetModal>
  );
};
