import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "../../i18n/index.jsx";
import { parseApiError } from "../../lib/api";
import { cancelarPaseRequest, crearPaseRequest, estadoPaseRequest, listChoferesPaseRequest, lugarDesdeGpsRequest, paseVigenteRequest } from "../../lib/pases.api";
import { textoDelQr } from "../../lib/paseQr";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { Select } from "../ui/Select";
import { SheetModal } from "../ui/SheetModal";
import { TextField } from "../ui/TextField";
import { CodigoQr } from "./CodigoQr";

const CADA_MS = 4000;

// Quien tiene el paquete genera el codigo: el otro chofer lo escanea (o lo escribe) y confirma. Hasta entonces sigue siendo de quien lo pasa.
export const PasarPaqueteModal = ({ record, onDismiss, onDone }) => {
  const t = useT();
  const [lugar, setLugar] = useState("");
  const [buscandoLugar, setBuscandoLugar] = useState(true);
  const [choferes, setChoferes] = useState([]);
  const [paraId, setParaId] = useState("");
  const [pase, setPase] = useState(null);
  const [recibidoPor, setRecibidoPor] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const escrito = useRef(false);

  useEffect(() => {
    listChoferesPaseRequest()
      .then(setChoferes)
      .catch(() => {});
    // Un codigo que sigue valiendo se vuelve a mostrar: cerrar la pantalla no lo anula.
    paseVigenteRequest(record.id)
      .then((vigente) => vigente && setPase(vigente))
      .catch(() => {});
    // El lugar se propone desde el GPS, sin pisar lo que ya se haya escrito.
    const sinGps = () => setBuscandoLugar(false);
    if (!navigator.geolocation) return sinGps();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        lugarDesdeGpsRequest({ lat: coords.latitude, lng: coords.longitude })
          .then((found) => !escrito.current && setLugar(found))
          .catch(() => {})
          .finally(sinGps),
      sinGps,
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
    return undefined;
  }, [record.id]);

  // Mientras se muestra el codigo se pregunta si ya lo confirmaron.
  useEffect(() => {
    if (!pase || recibidoPor) return undefined;
    const id = setInterval(() => {
      estadoPaseRequest(pase.id)
        .then((actual) => {
          if (actual.estado === "RECIBIDO") setRecibidoPor(actual.recibidoPor);
          else if (actual.estado !== "ESPERANDO") setPase(null);
        })
        .catch(() => {});
    }, CADA_MS);
    return () => clearInterval(id);
  }, [pase, recibidoPor]);

  const hacer = useCallback(async (accion) => {
    setSaving(true);
    setError("");
    try {
      await accion();
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setSaving(false);
    }
  }, []);

  const crear = () => hacer(async () => setPase(await crearPaseRequest({ recordId: record.id, paraId: paraId || null, lugar: lugar.trim() })));
  const cancelar = () =>
    hacer(async () => {
      await cancelarPaseRequest(pase.id);
      setPase(null);
    });

  return (
    <SheetModal open nested title={t("pase.passTitle")} onDismiss={recibidoPor ? onDone : onDismiss}>
      <div className="flex flex-col gap-4">
        {/* Con el codigo en pantalla estos datos van dentro de la tarjeta. */}
        {(recibidoPor || !pase) && (
          <div>
            <p className="text-[17px] font-semibold text-ink-50">{record.shipment || record.codigo}</p>
            <p className="text-[14px] text-ink-100">{record.destinazione}</p>
          </div>
        )}

        <Alert>{error}</Alert>

        {recibidoPor ? (
          <>
            <p role="status" className="rounded-2xl bg-success-500/10 px-4 py-3 text-[15px] font-semibold text-success-500">
              {t("pase.received", { name: recibidoPor })}
            </p>
            {record.estado !== "CONSEGNATO" && <p className="text-[13px] text-ink-300">{t("pase.afterPass")}</p>}
            <Button onClick={onDone}>{t("pase.done")}</Button>
          </>
        ) : pase ? (
          <>
            {/* Como un pase de Wallet: tarjeta blanca tambien con la app en oscuro, para que la camara lo lea bien. */}
            <div className="mx-auto w-full max-w-[360px] overflow-hidden rounded-[32px] bg-white text-center shadow-[0_24px_60px_-20px_rgba(0,0,0,0.55)] ring-1 ring-black/5">
              <div className="px-6 pt-5">
                <p className="text-[19px] font-semibold tracking-tight text-[#0b1b3a]">{record.shipment || record.codigo}</p>
                <p className="line-clamp-2 text-[13px] text-slate-500">{record.destinazione}</p>
              </div>
              <div className="px-6 pb-1 pt-3">
                <CodigoQr texto={textoDelQr(pase.codigo)} label={t("pase.qrLabel")} />
              </div>
              <p className="text-[36px] font-semibold tabular-nums tracking-[0.12em] text-[#0b1b3a]" aria-label={pase.codigo}>
                {pase.codigo.slice(0, 3)}
                <span className="inline-block w-3" />
                {pase.codigo.slice(3)}
              </p>
              <p className="mx-auto max-w-[260px] px-2 pb-5 text-[12.5px] leading-snug text-slate-500">{t("pase.scanHint")}</p>
              <div className="border-t border-dashed border-slate-200 bg-slate-50 px-6 py-3.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-400">{t("pase.place")}</p>
                <p className="mt-0.5 text-[13px] font-medium leading-snug text-slate-700">{pase.lugar}</p>
              </div>
            </div>
            <p role="status" className="flex items-center justify-center gap-2 text-[13px] font-medium text-ink-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-warning-500 opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-warning-500" />
              </span>
              {t("pase.waiting")}
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={() => void cancelar()}
              className="mx-auto min-h-[44px] rounded-full px-6 text-[15px] font-medium text-danger-500 transition hover:bg-danger-500/10 disabled:opacity-50"
            >
              {t("pase.cancel")}
            </button>
          </>
        ) : (
          <>
            <TextField
              id="pase-lugar"
              label={t("pase.place")}
              value={lugar}
              placeholder={buscandoLugar ? t("pase.locating") : t("pase.placeHint")}
              onChange={(e) => {
                escrito.current = true;
                setLugar(e.target.value);
              }}
            />
            <Select
              id="pase-para"
              label={t("pase.to")}
              value={paraId}
              onChange={(e) => setParaId(e.target.value)}
              options={[{ value: "", label: t("pase.anyone") }, ...choferes.map((c) => ({ value: c.id, label: `${c.nombre} ${c.apellido}` }))]}
            />
            <Button loading={saving} disabled={lugar.trim().length < 3} onClick={() => void crear()}>
              {t("pase.createCode")}
            </Button>
            <p className="text-[12px] text-ink-400">{t("pase.stillYours")}</p>
          </>
        )}
      </div>
    </SheetModal>
  );
};
