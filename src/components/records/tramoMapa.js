import { useEffect } from "react";

export const COLOR_TRAMO = "#ff9f0a";
// Lado minimo (en grados, unos 600 m) de lo que se encuadra: un tramo muy corto no deja el mapa pegado a la calle.
const LADO_MINIMO = 0.006;

export const opcionesLinea = (grosor, hayTramo) => ({ strokeColor: "#2f8dff", strokeWeight: grosor, strokeOpacity: hayTramo ? 0.35 : 0.9 });
export const opcionesTramo = (grosor) => ({ strokeColor: COLOR_TRAMO, strokeWeight: grosor + 2, strokeOpacity: 1, zIndex: 10 });

// Encuadra el mapa en el tramo elegido ({ camino, desde, hasta }); sin tramo, en todos los puntos.
export const useEncuadre = (map, puntos, tramo, margen) => {
  useEffect(() => {
    if (!map || !puntos.length || !window.google) return;
    const lugares = tramo ? [...tramo.camino, puntos[tramo.desde], puntos[tramo.hasta]] : puntos;
    const bounds = new window.google.maps.LatLngBounds();
    lugares.forEach((p) => bounds.extend({ lat: p.lat, lng: p.lng }));
    const centro = bounds.getCenter();
    bounds.extend({ lat: centro.lat() + LADO_MINIMO / 2, lng: centro.lng() + LADO_MINIMO / 2 });
    bounds.extend({ lat: centro.lat() - LADO_MINIMO / 2, lng: centro.lng() - LADO_MINIMO / 2 });
    map.fitBounds(bounds, margen);
    // "tramo" se arma en cada dibujado: basta con mirar cual es.
  }, [map, puntos, tramo?.hasta, margen]); // eslint-disable-line react-hooks/exhaustive-deps
};
