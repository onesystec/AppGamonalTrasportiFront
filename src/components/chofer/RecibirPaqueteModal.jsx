import { useCallback, useEffect, useState } from "react";
import clsx from "clsx";
import { useT } from "../../i18n/index.jsx";
import { parseApiError } from "../../lib/api";
import { toRomeDateTimeInputValue } from "../../lib/format";
import { consultarPaseRequest, recibirPaseRequest } from "../../lib/pases.api";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { SheetModal } from "../ui/SheetModal";
import { TextField } from "../ui/TextField";
import { EscanerQr } from "./EscanerQr";

const Opcion = ({ checked, onChange, children }) => (
  <label
    className={clsx(
      "flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 text-[14px] text-ink-50",
      checked ? "border-brand bg-brand/10" : "border-line/20"
    )}
  >
    <input type="radio" name="pase-desde" className="mt-0.5 h-4 w-4 shrink-0" checked={checked} onChange={onChange} />
    <span className="min-w-0">{children}</span>
  </label>
);

// Quien recibe: lee el QR o escribe el codigo (o entra por el paquete que le ofrecieron), dice desde donde va y confirma.
export const RecibirPaqueteModal = ({ entrante, onDismiss, onDone }) => {
  const t = useT();
  const [codigo, setCodigo] = useState("");
  const [escaneando, setEscaneando] = useState(false);
  const [pase, setPase] = useState(null);
  const [referencia, setReferencia] = useState(null);
  const [desde, setDesde] = useState("SALIDA");
  const [desdeTexto, setDesdeTexto] = useState("");
  const [lugar, setLugar] = useState("");
  const [hora, setHora] = useState(() => toRomeDateTimeInputValue(new Date()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const consultar = useCallback(async (ref) => {
    setSaving(true);
    setError("");
    try {
      const found = await consultarPaseRequest(ref);
      setPase(found);
      setReferencia(ref);
      setLugar(found.lugar);
      setDesde(found.previas[0]?.recordId ?? "SALIDA");
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setSaving(false);
    }
  }, []);

  useEffect(() => {
    // Despues del primer pintado: el efecto no cambia estado mientras se monta.
    if (entrante) void Promise.resolve().then(() => consultar({ id: entrante.id }));
  }, [entrante, consultar]);

  const leido = useCallback(
    (valor) => {
      setEscaneando(false);
      setCodigo(valor);
      void consultar({ codigo: valor });
    },
    [consultar]
  );

  const confirmar = async () => {
    setSaving(true);
    setError("");
    const previa = pase.previas.find((p) => p.recordId === desde);
    try {
      await recibirPaseRequest({
        ...referencia,
        lugar: lugar.trim(),
        hora,
        desde: previa ? "ENTREGA" : desde,
        ...(previa ? { desdeRecordId: previa.recordId } : {}),
        ...(desde === "OTRO" ? { desdeTexto: desdeTexto.trim() } : {}),
      });
      onDone();
    } catch (err) {
      setError(parseApiError(err).message);
      setSaving(false);
    }
  };

  const falta = !hora || lugar.trim().length < 3 || (desde === "OTRO" && desdeTexto.trim().length < 3);

  return (
    <SheetModal open nested title={t("pase.receiveTitle")} onDismiss={onDismiss}>
      <div className="flex flex-col gap-4">
        <Alert>{error}</Alert>

        {!pase && !entrante && (
          <>
            {escaneando ? (
              <EscanerQr onCodigo={leido} onCerrar={() => setEscaneando(false)} />
            ) : (
              <Button onClick={() => setEscaneando(true)}>{t("pase.scan")}</Button>
            )}
            <TextField
              id="pase-codigo"
              label={t("pase.typeCode")}
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
            />
            <Button variant="ghost" loading={saving} disabled={codigo.length !== 6} onClick={() => void consultar({ codigo })}>
              {t("pase.search")}
            </Button>
          </>
        )}

        {pase && (
          <>
            <div className="rounded-2xl bg-line/[0.06] px-4 py-3">
              <p className="text-[17px] font-semibold text-ink-50">{pase.servicio.codigo}</p>
              <p className="text-[14px] text-ink-100">{pase.servicio.destinazione}</p>
              <p className="text-[13px] text-ink-300">{t("pase.from", { name: pase.de })}</p>
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-[13px] font-medium text-ink-300">{t("pase.whereFrom")}</legend>
              {pase.previas.map((p) => (
                <Opcion key={p.recordId} checked={desde === p.recordId} onChange={() => setDesde(p.recordId)}>
                  {t("pase.fromDelivery", { place: p.destinazione || p.codigo })}
                  <span className="block text-[12px] text-ink-400">{t("pase.sameTrip", { code: p.codigo })}</span>
                </Opcion>
              ))}
              <Opcion checked={desde === "SALIDA"} onChange={() => setDesde("SALIDA")}>
                {t("pase.fromStart")}
              </Opcion>
              <Opcion checked={desde === "OTRO"} onChange={() => setDesde("OTRO")}>
                {t("pase.fromOther")}
              </Opcion>
              {desde === "OTRO" && (
                <TextField id="pase-desde-texto" label={t("pase.otherPlace")} placeholder={t("pase.placeHint")} value={desdeTexto} onChange={(e) => setDesdeTexto(e.target.value)} />
              )}
            </fieldset>

            <TextField id="pase-lugar-recibido" label={t("pase.place")} value={lugar} onChange={(e) => setLugar(e.target.value)} />
            <TextField id="pase-hora" label={t("pase.receivedAt")} type="datetime-local" value={hora} onChange={(e) => setHora(e.target.value)} />

            <Button loading={saving} disabled={falta} onClick={() => void confirmar()}>
              {t("pase.haveIt")}
            </Button>
          </>
        )}
      </div>
    </SheetModal>
  );
};
