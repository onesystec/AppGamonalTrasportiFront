import { useState } from "react";
import { useT } from "../../i18n/index.jsx";
import { parseApiError } from "../../lib/api";
import { toRomeDateTimeInputValue } from "../../lib/format";
import { declararKmRequest } from "../../lib/kmReclamo.api";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { SheetModal } from "../ui/SheetModal";
import { CamposKm, cuerpoKm, kmListo, valoresKm } from "./CamposKm";

// El servicio se anulo o reprogramo: el chofer declara lo que alcanzo a hacer. No cuenta hasta que la oficina lo aprueba.
export const KmDeclararModal = ({ item, onDismiss, onDone }) => {
  const t = useT();
  const [valores, setValores] = useState(() => valoresKm(toRomeDateTimeInputValue(item.fechaServicio) || ""));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const enviar = async () => {
    setSaving(true);
    setError("");
    try {
      await declararKmRequest(item.id, cuerpoKm(valores));
      onDone();
    } catch (err) {
      setError(parseApiError(err).message);
      setSaving(false);
    }
  };

  return (
    <SheetModal open nested title={t("km.title")} onDismiss={onDismiss}>
      <div className="flex flex-col gap-4">
        <p className="text-[15px] font-semibold text-ink-50">{item.shipment || item.codigo}</p>
        <CamposKm value={valores} onChange={setValores} />
        <Alert>{error}</Alert>
        <p className="text-[12px] text-ink-400">{t("km.note")}</p>
        <Button disabled={!kmListo(valores)} loading={saving} onClick={() => void enviar()}>
          {t("km.send")}
        </Button>
      </div>
    </SheetModal>
  );
};
