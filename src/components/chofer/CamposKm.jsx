import { useState } from "react";
import { useT } from "../../i18n/index.jsx";

export const CAMPO = "w-full min-w-0 rounded-xl border border-line/20 bg-transparent px-3 py-2.5 text-[15px] text-ink-50 outline-none focus:border-accent-500/60";
const ETIQUETA = "flex min-w-0 flex-col gap-1 text-[13px] text-ink-300";

export const valoresKm = (salida = "") => ({ km: "", salida, fin: "", espera: "", hasta: "", lat: null, lng: null });

// Con salida, fin y km ya se puede enviar; lo demas es opcional.
export const kmListo = (v) => v.km !== "" && Number(v.km) >= 0 && Boolean(v.salida) && Boolean(v.fin) && v.fin > v.salida;

// Lo que declara el chofer en un servicio anulado o reprogramado: km, salida, fin, espera y hasta donde llego.
export const CamposKm = ({ value, onChange }) => {
  const t = useT();
  const [buscando, setBuscando] = useState(false);
  const [sinUbicacion, setSinUbicacion] = useState(false);
  const set = (campo) => (e) => onChange({ ...value, [campo]: e.target.value });

  const usarUbicacion = () => {
    if (!navigator.geolocation) return setSinUbicacion(true);
    setBuscando(true);
    setSinUbicacion(false);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBuscando(false);
        onChange({ ...value, lat: coords.latitude, lng: coords.longitude });
      },
      () => {
        setBuscando(false);
        setSinUbicacion(true);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  return (
    <>
      <label className={ETIQUETA}>
        {t("km.field.km")}
        <input className={CAMPO} inputMode="decimal" type="number" min="0" step="0.1" value={value.km} onChange={set("km")} />
      </label>
      <label className={ETIQUETA}>
        {t("km.field.start")}
        <input className={CAMPO} type="datetime-local" value={value.salida} onChange={set("salida")} />
      </label>
      <label className={ETIQUETA}>
        {t("km.field.end")}
        <input className={CAMPO} type="datetime-local" value={value.fin} onChange={set("fin")} />
      </label>
      <label className={ETIQUETA}>
        {t("km.field.wait")}
        <input className={CAMPO} inputMode="decimal" type="number" min="0" step="0.25" value={value.espera} onChange={set("espera")} placeholder="0" />
      </label>
      <label className={ETIQUETA}>
        {t("km.field.reached")}
        <input className={CAMPO} value={value.hasta} maxLength={200} onChange={set("hasta")} placeholder={t("km.field.reachedHint")} />
      </label>
      <button type="button" onClick={usarUbicacion} disabled={buscando} className="-mt-2 self-start text-[13px] font-semibold text-accent-400 disabled:opacity-60">
        {value.lat != null ? t("km.location.saved") : buscando ? t("km.location.searching") : t("km.location.use")}
      </button>
      {sinUbicacion && <p className="-mt-2 text-[12px] text-warning-500">{t("km.location.failed")}</p>}
    </>
  );
};

// De los campos del formulario al cuerpo que espera la API.
export const cuerpoKm = (v) => ({
  km: Number(v.km),
  esperaHoras: Number(v.espera) || 0,
  salida: v.salida,
  fin: v.fin,
  hasta: v.hasta.trim() || undefined,
  lat: v.lat,
  lng: v.lng,
});
