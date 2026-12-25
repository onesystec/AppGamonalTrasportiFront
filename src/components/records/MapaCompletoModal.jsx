import { GoogleMap, Marker, PolylineF } from "@react-google-maps/api";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTheme } from "../../context/ThemeContext";
import { HIDE_POI_STYLES, NIGHT_MODE_STYLES } from "../../lib/mapStyles";
import { CloseIcon } from "../ui/icons";
import { opcionesLinea, opcionesTramo, useEncuadre } from "./tramoMapa";

const letra = (i) => String.fromCharCode(65 + i);

// El mapa del recorrido en grande. Se cierra con la X, tocando fuera o con Escape.
export const MapaCompletoModal = ({ record, puntos, linea, tramo, mapaListo, onClose }) => {
  const { theme } = useTheme();
  const [map, setMap] = useState(null);
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  useEncuadre(map, puntos, tramo, 60);

  return createPortal(
    <>
      <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Mapa completo">
        <button type="button" aria-label="Cerrar mapa" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-black/70" />
        <div className="glass-surface relative z-10 flex h-full max-h-[920px] w-full max-w-[1400px] flex-col gap-3 rounded-3xl bg-background p-4 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <h2 className="min-w-0 truncate text-[16px] font-semibold text-ink-50">Mapa del servicio {record.shipment || record.codigo}</h2>
            <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-full bg-line/10 p-2 text-ink-100 hover:bg-line/20">
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-line/[0.06]">
            {!puntos.length || !mapaListo ? (
              <div className="flex h-full items-center justify-center px-3 text-center text-[13px] text-ink-400">Mapa no disponible para este servicio.</div>
            ) : (
              <GoogleMap
                mapContainerStyle={{ width: "100%", height: "100%" }}
                center={{ lat: puntos[0].lat, lng: puntos[0].lng }}
                zoom={9}
                onLoad={setMap}
                onUnmount={() => setMap(null)}
                options={{ zoomControl: true, fullscreenControl: false, streetViewControl: false, mapTypeControl: false, clickableIcons: false, gestureHandling: "greedy", styles: theme === "dark" ? [...NIGHT_MODE_STYLES, ...HIDE_POI_STYLES] : HIDE_POI_STYLES }}
              >
                {linea.length > 1 && <PolylineF path={linea} options={opcionesLinea(5, Boolean(tramo))} />}
                {tramo && <PolylineF key={tramo.hasta} path={tramo.camino} options={opcionesTramo(5)} />}
                {puntos.map((p, i) => (
                  <Marker key={`${p.nombre}-${i}`} position={{ lat: p.lat, lng: p.lng }} title={p.nombre} label={{ text: letra(i), color: "#fff", fontSize: "12px", fontWeight: "700" }} zIndex={tramo?.hasta === i ? 1000 : tramo?.desde === i ? 999 : i} />
                ))}
              </GoogleMap>
            )}
          </div>

        </div>
      </div>
    </>,
    document.body,
  );
};
