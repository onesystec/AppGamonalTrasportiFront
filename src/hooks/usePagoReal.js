import { useEffect, useState } from "react";
import { getPagoServiciosRequest } from "../lib/finanzas.api";

// Pago real a choferes por servicio de un rango de meses (AAAA-MM), para que los numeros economicos usen lo que de verdad se paga y no una estimacion.
// Devuelve null mientras carga (o si falla: ahi se sigue con la estimacion de siempre) o:
//  - meses: Set de meses cargados.
//  - detalle: Map(id -> { total, base (km), espera, reperibilidad, combustible, litros }); combustible es una estimacion (km x consumo de la categoria x
//    precio del litro de benzina o diesel) y es null si no se pudo estimar (vehiculo sin categoria o sin combustible, o sin km).
//  - areaC: entradas al Area C del rango ({ id, targa, enteredAt, pagado, areaKey }); las pagadas son gasto.
//  - costos: { areaCEur, precioBenzinaEur, precioDieselEur } vigentes.
//  - tarifas: { mes: { kmBloque, kmBloqueDiaEur, kmBloqueNocheEur, horaDiaEur, horaNocheEur, esperaHoraEur, reperibilidadEur, tiempoRutaHastaKm } }, para explicar el calculo.
//  - adicionales: { mes: EUR }.
export const usePagoReal = (desde, hasta, enabled = true) => {
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!enabled || !desde || !hasta) return undefined;
    let cancelled = false;
    getPagoServiciosRequest({ desde, hasta })
      .then((d) => {
        if (!cancelled)
          setData({
            meses: new Set(d.meses),
            detalle: new Map(d.items.map((i) => [i.id, i])),
            areaC: d.areaC ?? [],
            costos: d.costos ?? { areaCEur: 0, precioBenzinaEur: 0, precioDieselEur: 0 },
            tarifas: d.tarifas ?? {},
            adicionales: d.adicionales ?? {},
          });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [desde, hasta, enabled]);

  return data;
};
