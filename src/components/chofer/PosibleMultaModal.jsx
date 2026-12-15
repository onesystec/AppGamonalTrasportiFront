import { GoogleMap, Marker, useJsApiLoader } from "@react-google-maps/api";
import clsx from "clsx";
import { useEffect, useMemo, useState } from "react";
import { SheetModal } from "../ui/SheetModal";
import { CameraIcon } from "../ui/icons";
import { formatDateTime } from "../../lib/format";

// Mismo arreglo vacio que el resto de los mapas: el script de Google Maps se carga una sola vez.
const GOOGLE_MAPS_LIBRARIES = [];

const MODOS = [
  ["map", "Mapa"],
  ["sat", "Satélite"],
  ["street", "Street View"],
];

const toRad = (deg) => (deg * Math.PI) / 180;
// Rumbo (0-360) para que Street View mire hacia la telecamara desde el punto de la calle donde hay imagen.
const bearing = (from, to) => {
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(toRad(to.lat));
  const x = Math.cos(toRad(from.lat)) * Math.sin(toRad(to.lat)) - Math.sin(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
};

const Dato = ({ label, value, tone }) => (
  <div className="rounded-xl bg-line/[0.06] px-3 py-2">
    <span className="block text-[11px] uppercase tracking-wide text-ink-400">{label}</span>
    <span className={clsx("block text-[15px] font-semibold", tone === "danger" ? "text-danger-500" : "text-ink-50")}>{value}</span>
  </div>
);

const Boton = ({ onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex-1 rounded-xl bg-line/[0.08] px-3 py-2.5 text-[13px] font-medium text-ink-100 transition hover:bg-line/15"
  >
    {children}
  </button>
);

// Una posible multa (paso por una telecamara de velocidad en rojo): donde fue, en mapa, satelite o Street View, los datos del paso
// y atajos utiles (abrir en Google Maps, como llegar, copiar coordenadas).
export const PosibleMultaModal = ({ multa, onDismiss }) => {
  const [mode, setMode] = useState("map");
  const [map, setMap] = useState(null);
  const [street, setStreet] = useState({ checked: false, ok: false, pano: null });
  const [copiado, setCopiado] = useState(false);
  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
    libraries: GOOGLE_MAPS_LIBRARIES,
  });

  const position = useMemo(() => (multa?.lat != null && multa?.lng != null ? { lat: multa.lat, lng: multa.lng } : null), [multa]);

  // Street View solo si hay imagen cerca de la telecamara.
  useEffect(() => {
    if (!isLoaded || !position) return;
    new window.google.maps.StreetViewService().getPanorama({ location: position, radius: 120 }, (data, status) => {
      if (status === "OK" && data?.location?.latLng) {
        const pano = { lat: data.location.latLng.lat(), lng: data.location.latLng.lng() };
        setStreet({ checked: true, ok: true, pano });
      } else {
        setStreet({ checked: true, ok: false, pano: null });
      }
    });
  }, [isLoaded, position]);

  useEffect(() => {
    if (!map) return undefined;
    const sv = map.getStreetView();
    if (mode === "street" && street.pano) {
      sv.setPosition(street.pano);
      sv.setPov({ heading: bearing(street.pano, position), pitch: 0 });
      sv.setOptions({ addressControl: false, fullscreenControl: false, enableCloseButton: false });
      sv.setVisible(true);
    } else {
      sv.setVisible(false);
      map.setMapTypeId(mode === "sat" ? "hybrid" : "roadmap");
    }
    return () => sv.setVisible(false);
  }, [map, mode, street.pano, position]);

  if (!multa) return null;

  const pct = multa.limitKmh ? Math.round((multa.overByKmh / multa.limitKmh) * 100) : null;
  const coords = position ? `${position.lat.toFixed(6)}, ${position.lng.toFixed(6)}` : null;
  const openMaps = () => window.open(`https://www.google.com/maps/search/?api=1&query=${position.lat},${position.lng}`, "_blank", "noopener");
  const openRoute = () => window.open(`https://www.google.com/maps/dir/?api=1&destination=${position.lat},${position.lng}`, "_blank", "noopener");
  const copiar = () => {
    navigator.clipboard?.writeText(coords).then(() => {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    });
  };

  return (
    <SheetModal open title="Posible multa" onDismiss={onDismiss} nested wide>
      <div className="flex flex-col gap-4">
        <p className="flex items-start gap-2 rounded-xl bg-danger-500/10 px-3.5 py-2.5 text-[13px] text-danger-500">
          <CameraIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {multa.camara ?? "Telecámara"} · {formatDateTime(multa.ts)}
          </span>
        </p>

        {position ? (
          <div className="flex flex-col gap-2">
            <div className="flex gap-1.5" role="tablist" aria-label="Vista del mapa">
              {MODOS.map(([key, label]) => {
                const disabled = key === "street" && street.checked && !street.ok;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={mode === key}
                    disabled={disabled}
                    onClick={() => setMode(key)}
                    className={clsx(
                      "flex-1 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition",
                      mode === key ? "bg-brand text-brand-foreground" : "bg-line/[0.08] text-ink-200 hover:bg-line/15",
                      disabled && "cursor-not-allowed opacity-40"
                    )}
                  >
                    {key === "street" && disabled ? "Sin Street View" : label}
                  </button>
                );
              })}
            </div>
            <div className="h-[280px] overflow-hidden rounded-2xl bg-line/[0.06]">
              {isLoaded ? (
                <GoogleMap
                  mapContainerStyle={{ width: "100%", height: "100%" }}
                  center={position}
                  zoom={17}
                  onLoad={setMap}
                  onUnmount={() => setMap(null)}
                  options={{ streetViewControl: false, mapTypeControl: false, fullscreenControl: false, clickableIcons: false }}
                >
                  <Marker position={position} title={multa.camara ?? "Telecámara"} />
                </GoogleMap>
              ) : (
                <p className="p-4 text-[13px] text-ink-300">{loadError ? "No se pudo cargar Google Maps." : "Cargando mapa…"}</p>
              )}
            </div>
          </div>
        ) : (
          <p className="rounded-xl bg-line/[0.06] px-3.5 py-3 text-[13px] text-ink-300">OneTrack no envió la ubicación de este paso.</p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Dato label="Fecha y hora" value={formatDateTime(multa.ts)} />
          <Dato label="Vehículo" value={multa.targa} />
          <Dato label="Límite" value={`${Math.round(multa.limitKmh)} km/h`} />
          <Dato label="Tu velocidad" value={`${Math.round(multa.speedKmh)} km/h`} tone="danger" />
          <Dato label="Exceso" value={`+${Math.round(multa.overByKmh)} km/h${pct != null ? ` (${pct}%)` : ""}`} tone="danger" />
          <Dato label="Telecámara" value={multa.camara ?? "Sin nombre"} />
        </div>

        <div className="flex flex-col gap-1.5 text-[12.5px] text-ink-300">
          <p>
            El {formatDateTime(multa.ts)} el vehículo {multa.targa} pasó por esta telecámara a {Math.round(multa.speedKmh)} km/h en un tramo limitado a{" "}
            {Math.round(multa.limitKmh)} km/h, superando el límite y la tolerancia.
          </p>
          <p className="text-ink-400">
            Es una <b>posible</b> multa: la velocidad sale del GPS del vehículo, no del radar, así que puede variar. Si llega la notificación oficial, la oficina te la
            enviará y aparecerá arriba, en Multas.
          </p>
        </div>

        {position && (
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Boton onClick={openMaps}>Abrir en Google Maps</Boton>
              <Boton onClick={openRoute}>Cómo llegar</Boton>
            </div>
            <Boton onClick={copiar}>{copiado ? "Copiado ✓" : `Copiar coordenadas (${coords})`}</Boton>
          </div>
        )}
      </div>
    </SheetModal>
  );
};
