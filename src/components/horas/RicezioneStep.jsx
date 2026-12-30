import { useRef, useState } from "react";
import { it } from "../../i18n/it";
import { useT } from "../../i18n";
import { parseApiError } from "../../lib/api";
import { guardarPruebaRequest } from "../../lib/records.api";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { FirmaPad } from "../ui/FirmaPad";
import { TextField } from "../ui/TextField";

const MOTIVOS = ["CONCIERGE", "ABSENT", "REFUSED", "OTHER"];
const nombreCompleto = (nombre) => nombre.trim().split(/\s+/).filter(Boolean).length >= 2;

// Nombre y firma de quien recibe el paquete (DHL los exige), antes de terminar el servicio. La parte que ve el destinatario va siempre en italiano;
// lo que decide el chofer cuando nadie firma, en su idioma. El nombre y la firma son datos personales: no se guardan en el telefono ni se registran.
export const RicezioneStep = ({ pendiente, onSaved, onClose }) => {
  const t = useT();
  const padRef = useRef(null);
  const [nombre, setNombre] = useState("");
  const [conTinta, setConTinta] = useState(false);
  const [sinFirma, setSinFirma] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const guardar = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await guardarPruebaRequest(pendiente.id, {
        recibidoPor: nombre.trim(),
        ...(sinFirma ? { motivo } : { firma: await padRef.current.toBlob() }),
      });
      onSaved();
    } catch (err) {
      setError(parseApiError(err).message);
      setSaving(false);
    }
  };

  const listo = sinFirma ? Boolean(motivo) : conTinta && nombreCompleto(nombre);
  const texto = (key) => (sinFirma ? t(key) : it[key]);

  return (
    <form onSubmit={guardar} className="flex flex-col gap-4" autoComplete="off">
      <div>
        <h2 className="text-[19px] font-semibold text-ink-50">{texto(sinFirma ? "ricezione.noOneTitle" : "ricezione.title")}</h2>
        <p className="mt-0.5 text-[13px] text-ink-300">
          {pendiente.codigo} &middot; {pendiente.destinazione}
        </p>
      </div>

      <Alert>{error}</Alert>

      {sinFirma && (
        <fieldset className="flex flex-col gap-2">
          {MOTIVOS.map((value) => (
            <label key={value} className="flex cursor-pointer items-center gap-3 rounded-xl bg-line/[0.05] px-4 py-3 text-[15px] text-ink-50">
              <input type="radio" name="motivo" value={value} checked={motivo === value} onChange={() => setMotivo(value)} />
              {t(`ricezione.reason.${value}`)}
            </label>
          ))}
        </fieldset>
      )}

      <TextField
        id="ricezione-nome"
        label={texto(sinFirma ? "ricezione.nameOptional" : "ricezione.name")}
        value={nombre}
        maxLength={120}
        autoComplete="off"
        autoCapitalize="words"
        spellCheck={false}
        onChange={(e) => setNombre(e.target.value)}
      />

      {/* Se oculta sin desmontarse, asi al volver sigue lo que ya se habia firmado. */}
      <div className={sinFirma ? "h-0 overflow-hidden" : ""}>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[13px] font-medium text-ink-300">{it["ricezione.signature"]}</span>
          <button type="button" disabled={saving} onClick={() => padRef.current.clear()} className="text-[13px] font-semibold text-accent-400">
            {it["ricezione.clear"]}
          </button>
        </div>
        <FirmaPad ref={padRef} onChange={setConTinta} label={it["ricezione.signature"]} />
      </div>

      <Button type="submit" loading={saving} disabled={!listo}>
        {texto(sinFirma ? "ricezione.continueWithout" : "ricezione.confirm")}
      </Button>
      <div className="flex items-center justify-between gap-3">
        <button type="button" disabled={saving} onClick={onClose} className="py-2 text-[13px] font-medium text-ink-300">
          {texto("ricezione.cancel")}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            setSinFirma((v) => !v);
            setMotivo("");
            setError("");
          }}
          className="py-2 text-[13px] font-semibold text-accent-400"
        >
          {texto(sinFirma ? "ricezione.backToSignature" : "ricezione.noOne")}
        </button>
      </div>
    </form>
  );
};
