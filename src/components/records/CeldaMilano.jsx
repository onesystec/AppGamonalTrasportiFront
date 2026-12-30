import clsx from "clsx";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "../../i18n";
import { parseApiError } from "../../lib/api";
import { APLICATIVO_LABELS, APLICATIVO_OPTIONS } from "../../lib/constants";
import { cargarUltimos, EVENTO_MILANO, olvidarUltimos, tomarPedido, zonaDe } from "../../lib/milano";
import { avisarServicioCambiado, updateRecordRequest } from "../../lib/records.api";

const ANCHO = 272;

// El Milano / Roma de un servicio DHL, debajo del chofer: al tocarlo sale una cuadricula de numeros y un toque lo guarda.
export const CeldaMilano = ({ record, sinChofer, editable, onSaved }) => {
  const t = useT();
  const [abierto, setAbierto] = useState(null); // { id, nombre } del chofer al que se le asigna
  const [ultimos, setUltimos] = useState(null);
  const [guardado, setGuardado] = useState(null); // lo recien elegido, hasta que llega el servicio actualizado
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [lugar, setLugar] = useState(null);
  const botonRef = useRef(null);
  const hojaRef = useRef(null);

  const esDhl = record.spedizzione === "DHL";
  const zona = zonaDe(record);
  const actual = guardado && guardado.antes === record.aplicativo ? guardado.valor : record.aplicativo;

  useEffect(() => {
    const revisar = () => {
      const chofer = tomarPedido(record.id);
      if (chofer) setAbierto(chofer);
    };
    revisar();
    window.addEventListener(EVENTO_MILANO, revisar);
    return () => window.removeEventListener(EVENTO_MILANO, revisar);
  }, [record.id]);

  useEffect(() => {
    if (!abierto) return undefined;
    let cancelado = false;
    cargarUltimos()
      .then((u) => !cancelado && setUltimos(u))
      .catch(() => !cancelado && setUltimos({}));
    return () => {
      cancelado = true;
    };
  }, [abierto]);

  // En el ordenador la lista va pegada a la celda; en el telefono sube desde abajo.
  const ubicar = useCallback(() => {
    if (window.innerWidth < 640 || !botonRef.current) {
      setLugar(null);
      return;
    }
    const r = botonRef.current.getBoundingClientRect();
    const alto = hojaRef.current?.offsetHeight ?? 240;
    const abajo = r.bottom + 6 + alto <= window.innerHeight;
    setLugar({ left: Math.max(8, Math.min(r.left, window.innerWidth - ANCHO - 8)), top: abajo ? r.bottom + 6 : Math.max(8, r.top - 6 - alto), width: ANCHO });
  }, []);

  useLayoutEffect(() => {
    if (!abierto) return undefined;
    ubicar();
    window.addEventListener("resize", ubicar);
    window.addEventListener("scroll", ubicar, true);
    return () => {
      window.removeEventListener("resize", ubicar);
      window.removeEventListener("scroll", ubicar, true);
    };
  }, [abierto, ubicar, ultimos, record]);

  useEffect(() => {
    if (!error) return undefined;
    const timer = setTimeout(() => setError(""), 6000);
    return () => clearTimeout(timer);
  }, [error]);

  if (!esDhl || (!abierto && !actual && (sinChofer || !editable))) return null;

  const choferId = abierto?.id ?? record.driver?.id;
  const sugerido = ultimos?.[choferId]?.[zona];
  const opciones = APLICATIVO_OPTIONS.filter((o) => o.value.startsWith(`${zona}_`));
  const zonaTexto = zona === "ROMA" ? "Roma" : "Milano";

  const elegir = async (valor) => {
    setAbierto(null);
    if (valor === actual) return;
    setGuardando(true);
    setError("");
    setGuardado({ antes: record.aplicativo, valor });
    try {
      await updateRecordRequest(record.id, { aplicativo: valor });
      olvidarUltimos();
      avisarServicioCambiado(record.id);
      onSaved?.();
    } catch (err) {
      setGuardado(null);
      setError(parseApiError(err).message);
    } finally {
      setGuardando(false);
    }
  };

  const abrir = () => setAbierto({ id: record.driver?.id, nombre: `${record.driver?.nombre ?? ""} ${record.driver?.apellido ?? ""}`.trim() });

  return (
    <span className="mt-1 block min-w-0">
      {editable ? (
        <button
          ref={botonRef}
          type="button"
          disabled={guardando}
          onClick={abrir}
          className={clsx(
            "max-w-full truncate rounded-md px-2 py-0.5 text-[11px] font-extrabold uppercase",
            actual ? "bg-warning-500 text-black" : "border border-danger-500/60 bg-danger-500/10 text-danger-500"
          )}
        >
          {actual ? (APLICATIVO_LABELS[actual] ?? actual) : t("milano.elegir", { zona: zonaTexto })}
        </button>
      ) : (
        <span ref={botonRef} className="inline-block rounded-md bg-warning-500 px-2 py-0.5 text-[11px] font-extrabold uppercase text-black">
          {APLICATIVO_LABELS[actual] ?? actual}
        </span>
      )}
      {error && (
        <span role="alert" className="mt-1 block text-[11px] font-medium text-danger-500">
          {error}
        </span>
      )}
      {abierto &&
        createPortal(
          // Los eventos de un portal suben por el arbol de React: se cortan aqui para que no abran ni cierren el servicio de la fila.
          <div
            className="fixed inset-0 z-[70]"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") setAbierto(null);
            }}
          >
            <button type="button" tabIndex={-1} aria-label={t("cards.close")} onClick={() => setAbierto(null)} className="absolute inset-0 cursor-default max-sm:bg-backdrop" />
            <div
              ref={hojaRef}
              role="dialog"
              aria-label={t("milano.elegir", { zona: zonaTexto })}
              style={lugar ?? undefined}
              className={clsx(
                "absolute border border-line/20 bg-background p-3 shadow-2xl",
                lugar ? "rounded-2xl" : "inset-x-0 bottom-0 rounded-t-3xl pb-[calc(env(safe-area-inset-bottom)+12px)]"
              )}
            >
              <p className="mb-2 truncate text-[13px] font-semibold text-ink-50">
                {t("milano.elegir", { zona: zonaTexto })}
                {abierto.nombre ? ` · ${abierto.nombre}` : ""}
              </p>
              {sugerido && (
                <button
                  type="button"
                  autoFocus
                  onClick={() => elegir(sugerido)}
                  className="mb-2 flex w-full items-center justify-between gap-2 rounded-xl bg-brand px-3 py-2.5 text-[14px] font-bold text-brand-foreground"
                >
                  <span>{APLICATIVO_LABELS[sugerido] ?? sugerido}</span>
                  <span className="text-[11px] font-medium opacity-80">{t("milano.ultimo")}</span>
                </button>
              )}
              <div className={clsx("grid gap-1.5", zona === "ROMA" ? "grid-cols-5" : "grid-cols-6")}>
                {opciones.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    aria-label={o.label}
                    aria-pressed={o.value === actual}
                    onClick={() => elegir(o.value)}
                    className={clsx(
                      "rounded-lg border py-2 text-[14px] font-semibold",
                      o.value === actual ? "border-warning-500 bg-warning-500 text-black" : "border-line/20 text-ink-50 hover:bg-line/10"
                    )}
                  >
                    {o.value.split("_")[1]}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setAbierto(null)} className="mt-2 w-full rounded-lg py-1.5 text-[13px] font-medium text-ink-300 hover:bg-line/10">
                {t("milano.ahoraNo")}
              </button>
            </div>
          </div>,
          document.body
        )}
    </span>
  );
};
