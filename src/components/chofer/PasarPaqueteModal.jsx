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
        <div>
          <p className="text-[17px] font-semibold text-ink-50">{record.shipment || record.codigo}</p>
          <p className="text-[14px] text-ink-100">{record.destinazione}</p>
        </div>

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
            <CodigoQr texto={textoDelQr(pase.codigo)} label={t("pase.qrLabel")} />
            <p className="text-center text-[34px] font-bold tracking-[0.3em] text-ink-50">{pase.codigo}</p>
            <p className="text-center text-[13px] text-ink-300">{t("pase.showCode", { place: pase.lugar })}</p>
            <p role="status" className="text-center text-[13px] font-medium text-warning-500">
              {t("pase.waiting")}
            </p>
            <Button variant="ghost" loading={saving} onClick={() => void cancelar()}>
              {t("pase.cancel")}
            </Button>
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
