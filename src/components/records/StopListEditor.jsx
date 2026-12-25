import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "../../i18n/index.jsx";
import { Button } from "../ui/Button";
import { TextField } from "../ui/TextField";
import { DEPOT_ORIGIN_LABEL } from "../../lib/constants";
import { DestinoSugerencias } from "./DestinoSugerencias";
import { PasosFronteraCheckboxes } from "./BrenneroCheckbox";
import { SalidaField } from "./SalidaField";

// Arma la direccion final que recibe el backend a partir de la parada (texto
// libre, puede incluir el CAP) + el campo CAP aparte (ayuda opcional para que
// la busqueda en el mapa sea mas precisa). Si el CAP ya esta en el texto no lo
// duplica.
// Una parada elegida de las sugerencias (con lat/lng) sale como { direccion, lat, lng }: no se geocodifica.
const DATOS_DE_PARADA = /\s*\([^()]*\b(?:ritiro|consegna)\b[^()]*\)\s*$/i;

export const combineStopAddress = ({ direccion, cap, lat, lng, magazzino, ciudad }) => {
  // Panel de Registros: Magazzino + Indirizzo + Ciudad se juntan en una sola direccion (la ciudad no se repite si ya esta escrita).
  const nombre = magazzino?.trim();
  const ciudadEscrita = ciudad?.trim();
  if (nombre || ciudadEscrita) {
    const completa = direccion.trim();
    const datos = DATOS_DE_PARADA.exec(completa)?.[0] ?? "";
    const calle = completa.slice(0, completa.length - datos.length);
    const juntas = [nombre, calle, ciudadEscrita && !calle.toLowerCase().includes(ciudadEscrita.toLowerCase()) ? ciudadEscrita : ""].filter(Boolean).join(", ");
    const capEscrito = cap?.trim();
    return `${!capEscrito || juntas.includes(capEscrito) ? juntas : `${juntas}, ${capEscrito}`}${datos}`;
  }
  const trimmedDireccion = direccion.trim();
  if (trimmedDireccion && lat != null && lng != null) return { direccion: trimmedDireccion, lat, lng };
  const trimmedCap = cap.trim();
  if (!trimmedCap || trimmedDireccion.includes(trimmedCap)) return trimmedDireccion;
  return [trimmedDireccion, trimmedCap].filter(Boolean).join(", ");
};

const ICONOS = {
  subir: "M6 15l6-6 6 6",
  bajar: "M6 9l6 6 6-6",
  eliminar: "M6 6l12 12M18 6L6 18",
};

// Boton de icono de una parada en el panel: 40px de lado para tocarlo comodo desde el celular.
const BotonParada = ({ icono, label, className = "", ...props }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={`flex h-10 w-10 items-center justify-center rounded-full text-ink-300 transition hover:bg-line/10 hover:text-ink-50 active:bg-line/15 disabled:pointer-events-none disabled:opacity-25 ${className}`}
    {...props}
  >
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONOS[icono]} />
    </svg>
  </button>
);

// Confirmacion chica junto a la "X" (en el celular se toca sin querer). Tocar fuera o Escape la cierra.
const ConfirmarEliminar = ({ n, onSi, onNo }) => {
  const t = useT();
  const ref = useRef(null);
  useEffect(() => {
    const fuera = (e) => !ref.current?.contains(e.target) && onNo();
    document.addEventListener("pointerdown", fuera);
    return () => document.removeEventListener("pointerdown", fuera);
  }, [onNo]);

  return (
    <div
      ref={ref}
      role="alertdialog"
      aria-label={t("paradas.confirmar", { n })}
      // Escape cierra solo esta confirmacion, no el panel del servicio.
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        onNo();
      }}
      className="absolute right-0 top-full z-30 w-56 rounded-2xl border border-line/15 bg-popover p-3 shadow-2xl"
    >
      <p className="text-[13px] font-medium text-ink-50">{t("paradas.confirmar", { n })}</p>
      <div className="mt-2 flex justify-end gap-1">
        <button type="button" autoFocus onClick={onNo} className="h-9 rounded-full px-3 text-[13px] font-medium text-ink-300 hover:bg-line/10 hover:text-ink-50">
          {t("paradas.cancelar")}
        </button>
        <button type="button" onClick={onSi} className="h-9 rounded-full bg-danger-500 px-4 text-[13px] font-semibold text-white hover:opacity-90">
          {t("paradas.si")}
        </button>
      </div>
    </div>
  );
};

// Lista ordenada de paradas de un servicio. Arranca en el punto de salida (campo "Salida", ver
// SalidaField: texto libre con sugerencias; si no se pasa "salida" se muestra el deposito fijo solo como
// referencia). Cada parada tiene una
// direccion de texto libre y un CAP opcional aparte (ayuda para que el backend
// geocodifique mejor); se combinan en un solo string antes de enviar al backend.
export const StopListEditor = ({ stops, onChange, error, disabled, salida, onSalidaChange, salidaError, salidaLabel, salidaSugerencias, sugerencias, salidaPorDefecto, pasaPorBrennero, onPasaPorBrenneroChange, pasaPorFrejus, onPasaPorFrejusChange, pais, desglosado = false }) => {
  const t = useT();
  // En el panel, cada parada es una sola linea (Indirizzo). Magazzino y Destinacion solo ayudan a escribirla y no se guardan aparte: quedan ocultos salvo
  // que se pidan con "Mostrar" (o que ya tengan algo escrito).
  const varias = stops.length > 1;
  const [verExtras, setVerExtras] = useState(false);
  // Parada cuya eliminacion se esta confirmando (su posicion), o null.
  const [porEliminar, setPorEliminar] = useState(null);
  const cerrarConfirmacion = useCallback(() => setPorEliminar(null), []);
  const updateStop = (index, field, value) => {
    const next = [...stops];
    next[index] = { ...next[index], [field]: value };
    onChange(next);
  };

  // Escribir a mano descarta la ubicacion exacta de una sugerencia: se geocodifica el texto al guardar.
  const typeAddress = (index, direccion) => {
    const next = [...stops];
    next[index] = { ...next[index], direccion, lat: null, lng: null };
    onChange(next);
  };

  // Magazzino / Ciudad: al escribir se descarta la ubicacion exacta, igual que con la direccion.
  const typeField = (index, field, value) => {
    const next = [...stops];
    next[index] = { ...next[index], [field]: value, lat: null, lng: null };
    onChange(next);
  };

  const pickSuggestion = (index, s) => {
    const next = [...stops];
    next[index] = { ...next[index], direccion: s.label, cap: "", lat: s.lat, lng: s.lng };
    onChange(next);
  };

  const addStop = () => onChange([...stops, { direccion: "", cap: "", lat: null, lng: null }]);

  const removeStop = (index) => {
    if (stops.length === 1) return;
    onChange(stops.filter((_, i) => i !== index));
  };

  const moveStop = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= stops.length) return;
    const next = [...stops];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-3">
      {salida && onSalidaChange ? (
        <>
          <SalidaField value={salida} onChange={onSalidaChange} disabled={disabled} error={salidaError} label={salidaLabel} sugerencias={salidaSugerencias} porDefecto={salidaPorDefecto} minimo={desglosado} />
          {onPasaPorBrenneroChange && !desglosado && (
            <PasosFronteraCheckboxes
              brennero={pasaPorBrennero}
              onBrennero={onPasaPorBrenneroChange}
              frejus={pasaPorFrejus}
              onFrejus={onPasaPorFrejusChange}
              disabled={disabled}
              pais={pais}
              direcciones={[salida, ...stops].map((punto) => punto?.direccion)}
            />
          )}
        </>
      ) : (
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-ink-300">Paradas</span>
          <p className="glass-surface-sm rounded-xl px-4 py-3 text-[14px] text-ink-300">
            Salida: {DEPOT_ORIGIN_LABEL}
          </p>
        </div>
      )}
      {salida && onSalidaChange && (
        <span className="-mb-1.5 block text-[13px] font-medium text-ink-300">Paradas</span>
      )}
      {desglosado && (
        <p className="-my-1 flex flex-wrap items-center gap-x-1 text-[12px] text-ink-400">
          {t(verExtras ? "paradas.opcionales" : "paradas.ocultos")}
          <button type="button" aria-expanded={verExtras} onClick={() => setVerExtras((v) => !v)} className="px-2 py-2 font-medium text-accent-400 hover:text-accent-300">
            {t(verExtras ? "paradas.ocultar" : "paradas.mostrar")}
          </button>
        </p>
      )}

      {stops.map((stop, index) => (
        <div key={index} className="flex flex-wrap items-start gap-2">
          {/* min-w-56: sin piso, el grupo direccion+CAP competia en la misma fila
              contra los 3 botones (Subir/Bajar/Eliminar) dentro del panel angosto de
              "Nuevo servicio" y quedaba comprimido a unos pocos px (bug reportado) -
              con flex-wrap en la fila y este piso, los botones pasan a la siguiente
              linea en vez de aplastar el campo. */}
          <div className="flex min-w-56 flex-1 flex-col gap-2">
            {desglosado ? (
              <div className="flex flex-col gap-2">
                {varias && (
                  // Numero y botones arriba: los campos usan todo el ancho. Nada se guarda hasta "Guardar cambios".
                  <div className="-mb-2 flex items-center justify-between">
                    <span className="text-[13px] font-medium text-ink-300">{t("paradas.parada", { n: index + 1 })}</span>
                    <div className="flex items-center">
                      <BotonParada icono="subir" label={t("paradas.subir", { n: index + 1 })} disabled={disabled || index === 0} onClick={() => moveStop(index, -1)} />
                      <BotonParada icono="bajar" label={t("paradas.bajar", { n: index + 1 })} disabled={disabled || index === stops.length - 1} onClick={() => moveStop(index, 1)} />
                      <div className="relative ml-2">
                        <BotonParada icono="eliminar" label={t("paradas.eliminar", { n: index + 1 })} className="hover:!text-danger-500" disabled={disabled} onClick={() => setPorEliminar(index)} />
                        {porEliminar === index && (
                          <ConfirmarEliminar
                            n={index + 1}
                            onNo={cerrarConfirmacion}
                            onSi={() => {
                              cerrarConfirmacion();
                              removeStop(index);
                            }}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                )}
                {(stop.magazzino || (verExtras && index === 0)) && <TextField label="Magazzino" value={stop.magazzino ?? ""} disabled={disabled} onChange={(e) => typeField(index, "magazzino", e.target.value)} />}
                {(stop.ciudad || verExtras) && <TextField label="Destinacion" value={stop.ciudad ?? ""} disabled={disabled} onChange={(e) => typeField(index, "ciudad", e.target.value)} />}
                <TextField
                  label={!varias || verExtras ? "Indirizzo" : undefined}
                  aria-label={varias ? `${t("paradas.parada", { n: index + 1 })}: Indirizzo` : undefined}
                  value={stop.direccion}
                  disabled={disabled}
                  onChange={(e) => typeAddress(index, e.target.value)}
                />
              </div>
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row">
                <TextField
                  className="flex-1"
                  placeholder="Ej: Via delle Industrie, 2e, Romanengo CR"
                  value={stop.direccion}
                  disabled={disabled}
                  onChange={(e) => typeAddress(index, e.target.value)}
                />
                <TextField
                  className="sm:w-28"
                  placeholder="CAP"
                  value={stop.cap}
                  disabled={disabled || stop.lat != null}
                  onChange={(e) => updateStop(index, "cap", e.target.value)}
                />
              </div>
            )}
            {!desglosado && (
            <DestinoSugerencias
              sugerencias={sugerencias}
              lat={stop.lat}
              lng={stop.lng}
              disabled={disabled}
              onPick={(s) => pickSuggestion(index, s)}
            />
            )}
            {!desglosado && stop.lat != null && <span className="text-[12px] text-ink-400">Ubicacion exacta guardada.</span>}
          </div>
          <div className={desglosado ? "hidden" : "flex shrink-0 items-center gap-3 pt-3"}>
            <Button
              variant="link"
              disabled={disabled || index === 0}
              onClick={() => moveStop(index, -1)}
            >
              Subir
            </Button>
            <Button
              variant="link"
              disabled={disabled || index === stops.length - 1}
              onClick={() => moveStop(index, 1)}
            >
              Bajar
            </Button>
            <Button
              variant="link"
              disabled={disabled || stops.length === 1}
              onClick={() => removeStop(index)}
            >
              Eliminar
            </Button>
          </div>
        </div>
      ))}

      {error && <span className="block text-[13px] text-danger-500">{error}</span>}

      <Button variant="ghost" className="w-auto" disabled={disabled} onClick={addStop}>
        + Agregar parada
      </Button>
    </div>
  );
};
