import { GoogleMap, Marker, Polyline, useJsApiLoader } from "@react-google-maps/api";
import { useEffect, useState } from "react";
import { useTheme } from "../../context/ThemeContext";
import { HIDE_POI_STYLES, NIGHT_MODE_STYLES } from "../../lib/mapStyles";
import { horaSalidaGiro } from "../../lib/giro";
import { getCircuitoMapaRequest } from "../../lib/records.api";
import { GlassCard } from "../ui/GlassCard";
import { Spinner } from "../ui/Spinner";
import { CircuitoMapaModal } from "./CircuitoMapaModal";
import { MapaCompletoModal } from "./MapaCompletoModal";

// Mismo arreglo vacio que el resto de los mapas: el script de Google Maps se carga una sola vez.
const GOOGLE_MAPS_LIBRARIES = [];
const letra = (i) => String.fromCharCode(65 + i);

// El recorrido del servicio al lado del formulario: los puntos en orden, el mapa con la ruta y los km.
export const RecorridoCard = ({ record }) => {
  const { theme } = useTheme();
  const { isLoaded, loadError } = useJsApiLoader({ googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY, libraries: GOOGLE_MAPS_LIBRARIES });
  const [data, setData] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [map, setMap] = useState(null);
  const [completo, setCompleto] = useState(false);
  const [mapaGrande, setMapaGrande] = useState(false);

  useEffect(() => {
    let cancelado = false;
    getCircuitoMapaRequest(record.id)
      .then((d) => !cancelado && (setData(d), setFallo(false)))
      .catch(() => !cancelado && setFallo(true));
    return () => {
      cancelado = true;
    };
  }, [record.id, record.updatedAt]);

  const puntos = data?.puntos ?? [];
  const linea = (data?.rutas?.length ? data.rutas.flatMap((r) => r.geometria?.coordinates ?? []) : (data?.geometria?.coordinates ?? [])).map(([lng, lat]) => ({ lat, lng }));
  // Sin circuito calculable se listan al menos las direcciones del servicio.
  const nombres = puntos.length ? puntos.map((p) => p.nombre) : [record.salida?.direccion, ...(record.stops?.map((s) => s.direccion) ?? [record.destinazione])].filter(Boolean);

  // La hora de salida de un giro va junto al primer punto que es la salida (no en la vuelta al mismo lugar).
  const horaSalida = horaSalidaGiro(record);
  const iSalida = horaSalida ? nombres.indexOf(record.salida?.direccion) : -1;

  useEffect(() => {
    if (!map || !data?.puntos?.length || !window.google) return;
    const bounds = new window.google.maps.LatLngBounds();
    data.puntos.forEach((p) => bounds.extend({ lat: p.lat, lng: p.lng }));
    map.fitBounds(bounds, 28);
  }, [map, data]);

  return (
    <GlassCard className="!p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-ink-50">Recorrido</h2>
        <div className="flex items-center gap-3">
          {puntos.length > 0 && (
            <button type="button" onClick={() => setMapaGrande(true)} className="text-[12px] font-medium text-accent-400 hover:text-accent-300">
              Ver mapa completo
            </button>
          )}
          {data?.circuito && (
            <button type="button" onClick={() => setCompleto(true)} className="text-[12px] font-medium text-accent-400 hover:text-accent-300">
              Ver km por tramo
            </button>
          )}
        </div>
      </div>

      <ol className="mt-2 flex flex-col gap-1.5">
        {nombres.map((nombre, i) => (
          <li key={`${nombre}-${i}`} className="flex items-center gap-2 text-[13px] text-ink-100">
            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${i === 0 ? "bg-success-500" : "bg-[#2f8dff]"}`}>{letra(i)}</span>
            <span className="min-w-0 truncate" title={nombre}>
              {nombre}
            </span>
            {i === iSalida && <span className="shrink-0 font-semibold">· {horaSalida}</span>}
          </li>
        ))}
      </ol>

      <div className="mt-3 h-56 overflow-hidden rounded-xl bg-line/[0.06] lg:h-64">
        {!data && !fallo ? (
          <div className="flex h-full items-center justify-center">
            <Spinner />
          </div>
        ) : !puntos.length || loadError || !isLoaded ? (
          <div className="flex h-full items-center justify-center px-3 text-center text-[12px] text-ink-400">Mapa no disponible para este servicio.</div>
        ) : (
          <GoogleMap
            mapContainerStyle={{ width: "100%", height: "100%" }}
            center={{ lat: puntos[0].lat, lng: puntos[0].lng }}
            zoom={9}
            onLoad={setMap}
            onUnmount={() => setMap(null)}
            options={{ disableDefaultUI: true, zoomControl: true, clickableIcons: false, gestureHandling: "cooperative", styles: theme === "dark" ? [...NIGHT_MODE_STYLES, ...HIDE_POI_STYLES] : HIDE_POI_STYLES }}
          >
            {linea.length > 1 && <Polyline path={linea} options={{ strokeColor: "#2f8dff", strokeWeight: 4, strokeOpacity: 0.9 }} />}
            {puntos.map((p, i) => (
              <Marker key={`${p.nombre}-${i}`} position={{ lat: p.lat, lng: p.lng }} title={p.nombre} label={{ text: letra(i), color: "#fff", fontSize: "11px", fontWeight: "700" }} />
            ))}
          </GoogleMap>
        )}
      </div>

      {record.kilometros != null && (
        <p className="mt-3 text-[13px] text-ink-300">
          Km del servicio: <b className="text-ink-50">{record.kilometros.toLocaleString("es-ES")} km</b>
        </p>
      )}
      {mapaGrande && <MapaCompletoModal record={record} puntos={puntos} linea={linea} mapaListo={isLoaded && !loadError} onClose={() => setMapaGrande(false)} />}
      {completo && <CircuitoMapaModal recordId={record.id} onClose={() => setCompleto(false)} />}
    </GlassCard>
  );
};
