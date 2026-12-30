import clsx from "clsx";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { cargarChoferes, choferSinAsignar } from "./CeldaAsignable";
import { horaRoma } from "./TarjetaServicio";
import { cargarUltimos, pedirMilano } from "../../lib/milano";
import { Alert } from "../ui/Alert";
import { CloseIcon } from "../ui/icons";
import { useT } from "../../i18n";
import { parseApiError } from "../../lib/api";
import { avisarServicioCambiado, listRecordsByDayRequest, updateRecordRequest } from "../../lib/records.api";

const NO_CUENTAN = ["ANNULLATO", "RISCHEDULATO"];
const nombreDe = (u) => `${u.nombre} ${u.apellido}`.trim();

// Elegir chofer en el celular: lista que sube desde abajo, con lo que ya tiene cada uno el dia del servicio. Un toque asigna.
export const HojaChofer = ({ record, onClose, onSaved }) => {
  const t = useT();
  const [lista, setLista] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [guardando, setGuardando] = useState("");
  const [error, setError] = useState("");

  // Se espera a tener las dos cosas: si la lista se reordenara despues de aparecer, se podria tocar a quien no se queria.
  useEffect(() => {
    let cancelado = false;
    if (record.spedizzione === "DHL") cargarUltimos().catch(() => {});
    const dia = new Date(record.fechaServicio);
    Promise.all([cargarChoferes(), listRecordsByDayRequest(dia.getUTCFullYear(), dia.getUTCMonth() + 1, dia.getUTCDate()).catch(() => null)])
      .then(([choferes, delDia]) => {
        if (cancelado) return;
        const filas = choferes
          .filter((u) => !choferSinAsignar({ driver: u }))
          .map((u) => {
            const suyos = delDia?.filter((r) => r.id !== record.id && r.driver?.id === u.id && !NO_CUENTAN.includes(r.estado));
            const horas = (suyos ?? []).filter((r) => r.eta && !r.etaPendiente).sort((a, b) => new Date(a.eta) - new Date(b.eta));
            return { id: u.id, nombre: nombreDe(u), cuantos: suyos?.length ?? null, horas: horas.slice(0, 3).map((r) => horaRoma(r.eta)), oficina: u.cargo !== "CHOFER" && !suyos?.length };
          })
          .sort((a, b) => a.oficina - b.oficina || (a.cuantos ?? 0) - (b.cuantos ?? 0) || a.nombre.localeCompare(b.nombre));
        setLista(filas);
      })
      .catch((err) => !cancelado && setError(parseApiError(err).message));
    return () => {
      cancelado = true;
    };
  }, [record.id, record.fechaServicio, record.spedizzione]);

  useEffect(() => {
    const alTeclear = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [onClose]);

  const elegir = async (id) => {
    setGuardando(id);
    setError("");
    try {
      await updateRecordRequest(record.id, { driverId: id });
      avisarServicioCambiado(record.id);
      if (record.spedizzione === "DHL") pedirMilano(record.id, { id, nombre: lista?.find((f) => f.id === id)?.nombre ?? "" });
      onSaved();
    } catch (err) {
      setError(parseApiError(err).message);
      setGuardando("");
    }
  };

  const texto = busqueda.trim().toLowerCase();
  const visibles = lista?.filter((f) => f.nombre.toLowerCase().includes(texto));

  return createPortal(
    <div className="fixed inset-0 z-[60] flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={t("cards.assign")}>
      <button type="button" aria-label={t("cards.close")} onClick={onClose} className="absolute inset-0 bg-backdrop backdrop-blur-sm" />
      <div className="relative flex max-h-[85dvh] flex-col rounded-t-3xl border-t border-line/20 bg-background px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
        <span className="mx-auto mb-2 h-1 w-10 shrink-0 rounded-full bg-line/25" />
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 truncate text-[16px] font-semibold text-ink-50">
            {record.eta && !record.etaPendiente ? `${horaRoma(record.eta)} · ` : ""}
            {record.destinazione || t("cards.noDestination")}
          </p>
          <button type="button" onClick={onClose} aria-label={t("cards.close")} className="rounded-lg p-1 text-ink-300">
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder={t("cards.search")}
          aria-label={t("cards.search")}
          className="mt-3 w-full shrink-0 rounded-xl border border-line/20 bg-transparent px-3 py-2.5 text-[16px] text-ink-50"
        />
        <Alert>{error}</Alert>
        <ul className="mt-1 min-h-0 flex-1 overflow-y-auto">
          {!lista && !error && <li className="py-6 text-center text-[13px] text-ink-300">{t("cards.loading")}</li>}
          {visibles?.length === 0 && <li className="py-6 text-center text-[13px] text-ink-300">{t("cards.noMatch")}</li>}
          {visibles?.map((f) => (
            <li key={f.id} className="border-b border-line/10 last:border-b-0">
              <button
                type="button"
                disabled={Boolean(guardando) || f.id === record.driver?.id}
                onClick={() => elegir(f.id)}
                className="flex w-full items-center justify-between gap-3 py-3.5 text-left disabled:opacity-50"
              >
                <span className="min-w-0 truncate text-[15px] text-ink-50">{f.nombre}</span>
                <span className={clsx("shrink-0 text-[12px]", f.cuantos === 0 ? "text-success-500" : "text-ink-300")}>
                  {guardando === f.id
                    ? t("cards.saving")
                    : f.cuantos == null
                      ? ""
                      : f.cuantos === 0
                        ? t("cards.free")
                        : [t("cards.services", { count: f.cuantos }), f.horas.join(", ")].filter(Boolean).join(" · ")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body
  );
};
