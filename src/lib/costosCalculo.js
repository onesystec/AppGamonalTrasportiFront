import { formatCurrency } from "./format";

// Explicacion, en palabras simples, de como se calcula cada fila de "Costos operativos" (la que se abre al tocarla): las reglas, un resumen y el detalle
// servicio por servicio. Usa lo mismo que el calculo del Resumen (ver computeEconomicStats), asi lo que se explica suma lo que se muestra.
// Cada calculo es { reglas: [texto], resumen, lineas: [{ titulo, sub, formula, monto }], excluidas: { titulo, lineas } | null, vacio, enlace }.

const eur = (n) => formatCurrency(n);
const num = (n, d = 1) => Number(n ?? 0).toLocaleString("es-AR", { maximumFractionDigits: d });
const dia = (value) => new Date(value).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", timeZone: "Europe/Rome" });
const monthKey = (value) => new Date(value).toLocaleDateString("en-CA", { timeZone: "Europe/Rome" }).slice(0, 7);
const horas = (h) => {
  const min = Math.round((h ?? 0) * 60);
  const hh = Math.floor(min / 60);
  const mm = min % 60;
  return [hh ? `${hh} h` : null, mm ? `${mm} min` : null].filter(Boolean).join(" ") || "0 h";
};
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// Consumo medio (litros cada 100 km) de cada categoria de vehiculo: el punto medio de su rango (espejo de config/faltantes.js del backend).
const CONSUMO_MEDIO_L100 = { "Auto - Furgoncino": 6.75, "H1 - L1": 8.25, "H2 - L2": 9.75, Casonato: 12.5 };

const quien = (r) => {
  const chofer = r.driver ? `${r.driver.nombre ?? ""} ${r.driver.apellido ?? ""}`.trim() : "";
  return [chofer, r.vehicle?.targa].filter(Boolean).join(" · ");
};
const tituloServicio = (r) => `${dia(r.fechaServicio)} · ${r.codigo ?? r.destinazione ?? "Servicio"}`;
const linea = (r, formula, monto) => ({ titulo: tituloServicio(r), sub: quien(r), formula, monto });
const porMonto = (lineas) => [...lineas].sort((a, b) => b.monto - a.monto);

// La tarifa mas reciente de los servicios del periodo: es la que se describe en las reglas.
const tarifaReciente = (scoped, pagoReal) => {
  const meses = [...new Set(scoped.map((r) => monthKey(r.fechaServicio)))].sort().reverse();
  for (const m of meses) if (pagoReal?.tarifas?.[m]) return pagoReal.tarifas[m];
  return null;
};

const detalleDe = (r, pagoReal) => (pagoReal && pagoReal.meses.has(monthKey(r.fechaServicio)) ? (pagoReal.detalle.get(r.id) ?? null) : null);

const calculoKm = (scoped, pagoReal) => {
  const t = tarifaReciente(scoped, pagoReal);
  const reglas = ["Cada servicio entregado se paga por los km de su circuito (o los km que fijo la oficina)."];
  if (t?.pagoPorCategoria) {
    const c = t.categoria ?? {};
    reglas.length = 0;
    reglas.push(
      `Desde Octubre 2026 se paga por categoría (Junior, Senior o Master según los km del mes de cada chofer): conducción = km ÷ factor (85, 90 o 95) x ${eur(c.conduccionEur ?? 10)}, más los bonos de disponibilidad y productividad y lo que la oficina ajuste a mano.`,
      "El pago del mes de cada chofer se reparte entre sus servicios según sus km: así cada servicio suma lo que de verdad se paga."
    );
  } else if (t?.kmBloque) reglas.push(`Cada ${num(t.kmBloque, 0)} km valen ${eur(t.kmBloqueDiaEur)} si salen de dia y ${eur(t.kmBloqueNocheEur)} si salen de noche.`);
  if (t?.tiempoRutaHastaKm && !t?.pagoPorCategoria)
    reglas.push(`Los servicios cortos (menos de ${num(t.tiempoRutaHastaKm, 0)} km) se pagan por el tiempo de ruta: ${eur(t.horaDiaEur)} la hora de dia y ${eur(t.horaNocheEur)} de noche.`);
  reglas.push("Un viaje con varios servicios se paga una sola vez, en el servicio principal.");

  const lineas = [];
  for (const r of scoped) {
    const d = detalleDe(r, pagoReal);
    if (!d || !(d.base > 0)) continue;
    const tm = pagoReal.tarifas?.[monthKey(r.fechaServicio)];
    const esDia = d.franja !== "NOCHE";
    const franja = esDia ? "de dia" : "de noche";
    let formula = `${num(d.km)} km pagados`;
    if (tm?.pagoPorCategoria) {
      formula = `${num(d.km)} km: parte del pago por categoría de su chofer (conducción + bonos)${d.totalAntiguo != null ? ` · antes ${eur(d.totalAntiguo)}` : ""}`;
    } else if (tm && d.km > 0) {
      if (d.tiempoRuta) {
        const tarifaHora = esDia ? tm.horaDiaEur : tm.horaNocheEur;
        if (Math.abs(d.horasManejo * tarifaHora - d.base) < 0.05)
          formula = `Servicio corto (${num(d.km)} km): ${horas(d.horasManejo)} de ruta x ${eur(tarifaHora)} por hora, ${franja}`;
      } else if (tm.kmBloque) {
        const valorBloque = esDia ? tm.kmBloqueDiaEur : tm.kmBloqueNocheEur;
        if (Math.abs((d.km / tm.kmBloque) * valorBloque - d.base) < 0.05)
          formula = `${num(d.km)} km ÷ ${num(tm.kmBloque, 0)} = ${num(d.km / tm.kmBloque, 2)} bloques x ${eur(valorBloque)}, ${franja}`;
      }
    }
    lineas.push(linea(r, formula, d.base));
  }
  const total = lineas.reduce((s, l) => s + l.monto, 0);
  return { reglas, resumen: `${plural(lineas.length, "servicio", "servicios")} = ${eur(total)}`, lineas: porMonto(lineas) };
};

const TIPO_REPERIBILIDAD = { NOCHE: "Servicio de noche", FIN_DE_SEMANA: "Fin de semana", FESTIVO: "Dia festivo" };

const calculoReperibilidad = (scoped, pagoReal) => {
  const t = tarifaReciente(scoped, pagoReal);
  const reglas = [
    `Extra fijo${t?.reperibilidadEur ? ` de ${eur(t.reperibilidadEur)}` : ""} por cada servicio que sale fuera del horario laboral: de noche, en fin de semana o en dia festivo.`,
    "Se suma una sola vez por servicio, ademas del pago de km.",
  ];
  const lineas = [];
  for (const r of scoped) {
    const d = detalleDe(r, pagoReal);
    if (!d || !(d.reperibilidad > 0)) continue;
    lineas.push(linea(r, `${TIPO_REPERIBILIDAD[d.reperibilidadTipo] ?? "Fuera de horario"}: extra fijo`, d.reperibilidad));
  }
  const total = lineas.reduce((s, l) => s + l.monto, 0);
  return { reglas, resumen: `${plural(lineas.length, "servicio", "servicios")} x ${eur(t?.reperibilidadEur ?? 0)} = ${eur(total)}`, lineas: porMonto(lineas) };
};

const calculoEspera = (scoped, pagoReal) => {
  const t = tarifaReciente(scoped, pagoReal);
  const reglas = [
    `Solo se paga la espera que un responsable aprobo: horas aprobadas x ${t?.esperaHoraEur ? eur(t.esperaHoraEur) : "la tarifa"} por hora.`,
    "La espera que el chofer declaro y todavia no se aprobo no se paga (aparece abajo como pendiente).",
  ];
  const lineas = [];
  const pendientes = [];
  for (const r of scoped) {
    const d = detalleDe(r, pagoReal);
    if (!d) continue;
    if (d.espera > 0) {
      const tm = pagoReal.tarifas?.[monthKey(r.fechaServicio)];
      lineas.push(linea(r, `${horas(d.esperaHoras)} aprobadas${tm?.esperaHoraEur ? ` x ${eur(tm.esperaHoraEur)} por hora` : ""}`, d.espera));
    }
    if (d.esperaPendienteHoras > 0) {
      const tm = pagoReal.tarifas?.[monthKey(r.fechaServicio)];
      pendientes.push(linea(r, `${horas(d.esperaPendienteHoras)} esperando aprobacion: no se paga todavia`, (tm?.esperaHoraEur ?? 0) * d.esperaPendienteHoras));
    }
  }
  const total = lineas.reduce((s, l) => s + l.monto, 0);
  const horasTotal = scoped.reduce((s, r) => s + (detalleDe(r, pagoReal)?.esperaHoras ?? 0), 0);
  return {
    reglas,
    resumen: lineas.length ? `${horas(horasTotal)} aprobadas = ${eur(total)}` : `Sin espera aprobada = ${eur(0)}`,
    lineas: porMonto(lineas),
    vacio: "En este periodo no hay espera aprobada, por eso este monto es cero.",
    excluidas: pendientes.length ? { titulo: `Espera pendiente de aprobar (${pendientes.length}): no suma`, lineas: porMonto(pendientes), monto: false } : null,
  };
};

const NOMBRE_COMBUSTIBLE = { BENZINA: "benzina", DIESEL: "diesel" };

const calculoCombustible = (scoped, pagoReal) => {
  const c = pagoReal?.costos ?? {};
  const reglas = [
    "Es un calculo aproximado: no usa los tickets de combustible, porque cada vehiculo marca su propio gasto.",
    "Litros = km del servicio x consumo medio de la categoria del vehiculo ÷ 100.",
    `Costo = litros x precio del litro de su combustible (benzina ${eur(c.precioBenzinaEur)}, diesel ${eur(c.precioDieselEur)}; se cambian en Finanzas > Resumen).`,
    `Consumo medio por 100 km: ${Object.entries(CONSUMO_MEDIO_L100)
      .map(([nombre, v]) => `${nombre} ${num(v, 2)} L`)
      .join(", ")}.`,
  ];
  const lineas = [];
  const sinEstimar = [];
  for (const r of scoped) {
    const d = detalleDe(r, pagoReal);
    if (!d || d.incluidoEnViaje) continue;
    if (d.combustible != null) {
      const precio = d.combustibleTipo === "DIESEL" ? c.precioDieselEur : c.precioBenzinaEur;
      lineas.push(
        linea(
          r,
          `${num(d.kmCombustible)} km x ${num(d.consumoL100, 2)} L/100 km = ${num(d.litros)} L x ${eur(precio)} por litro (${NOMBRE_COMBUSTIBLE[d.combustibleTipo]})`,
          d.combustible
        )
      );
    } else {
      const motivo = !d.consumoL100 ? "el vehiculo no tiene categoria de consumo" : !d.combustibleTipo ? "el vehiculo no tiene combustible cargado" : "el servicio no tiene km";
      sinEstimar.push({ ...linea(r, `No se pudo estimar: ${motivo}`, 0) });
    }
  }
  const total = lineas.reduce((s, l) => s + l.monto, 0);
  const litros = lineas.length ? scoped.reduce((s, r) => s + (detalleDe(r, pagoReal)?.litros ?? 0), 0) : 0;
  return {
    reglas,
    resumen: `${plural(lineas.length, "servicio", "servicios")} = ${num(litros, 0)} L aprox. = ${eur(total)}`,
    lineas: porMonto(lineas),
    excluidas: sinEstimar.length ? { titulo: `Sin estimar (${sinEstimar.length}): no suman`, lineas: sinEstimar, monto: false } : null,
  };
};

const calculoAreaC = (areaC, pagoReal) => {
  const importe = pagoReal?.costos?.areaCEur ?? 0;
  const reglas = [
    `Cada entrada al Area C que se marca como pagada en Finanzas cuenta como un gasto de ${eur(importe)}.`,
    "Si la entrada sigue sin pagar, todavia no suma: aparece abajo para saber cual falta.",
  ];
  const fila = (e, formula, monto) => ({ titulo: `${dia(e.enteredAt)} · ${e.targa}`, sub: "", formula, monto });
  const pagadas = areaC.pagadasLista.map((e) => fila(e, "Entrada pagada", importe));
  const sinPagar = areaC.sinPagar.map((e) => fila(e, "Sin pagar: no suma todavia", 0));
  return {
    reglas,
    resumen: `${plural(pagadas.length, "entrada pagada", "entradas pagadas")} x ${eur(importe)} = ${eur(pagadas.length * importe)}`,
    lineas: pagadas,
    vacio: "En este periodo no hay Area C pagada.",
    excluidas: sinPagar.length ? { titulo: `Sin pagar (${sinPagar.length}): no suman`, lineas: sinPagar, monto: false } : null,
    enlace: sinPagar.length ? { to: "/finanzas/area-c", label: "Ir a Finanzas > Area C" } : null,
  };
};

const REGLA_MANUAL = {
  peajes: "Suma de los peajes de cada servicio. Si el servicio tiene peajes asignados desde Mancato, mandan sobre lo cargado a mano.",
  vignetta: "Suma de la vignetta cargada en cada servicio.",
  costoHotel: "Suma del hotel cargado en cada servicio.",
  costoTraforoFrejusBrennero: "Suma de los traforos (Frejus/Brennero) cargados en cada servicio.",
  costoOtros: "Suma de otros gastos cargados en cada servicio.",
};

const calculoManual = (field, scoped) => {
  const lineas = scoped.filter((r) => r[field] > 0).map((r) => linea(r, "Cargado en el servicio", r[field]));
  const total = lineas.reduce((s, l) => s + l.monto, 0);
  return {
    reglas: [REGLA_MANUAL[field], "No se estima: es lo que la oficina o el chofer cargo."],
    resumen: `${plural(lineas.length, "servicio", "servicios")} = ${eur(total)}`,
    lineas: porMonto(lineas),
    vacio: "En este periodo no hay gastos de este tipo.",
  };
};

const BASE_PRECIO = {
  TRAMO: (p) => `promedio de ${p.n} avisos de ese tramo`,
  OFICIAL: (p) => `~${num(p.km, 0)} km × ${num(p.eurKm * 100, 2)} c€/km de ${p.concesionaria}, clase ${p.clase}${p.verificado === false ? " (tarifa sin confirmar)" : ""}`,
  FIJO: (p) => `tarifa fija por barrera de ${p.concesionaria}${p.verificado === false ? " (valor aproximado, sin confirmar)" : ""}`,
  KM: (p) => `por distancia, ~${num(p.km, 0)} km`,
  REFERENCIA: (p) => `~${num(p.km, 0)} km × ${num(p.eurKm * 100, 2)} c€/km (tarifa de referencia, concesionaria sin identificar)`,
  UNICO: () => "promedio de las barreras",
  TIPICO: (p) => `caseta suelta: ~${num(p.km, 0)} km × ${num(p.eurKm * 100, 2)} c€/km de ${p.concesionaria}, clase ${p.clase}${p.verificado === false ? " (tarifa sin confirmar)" : ""}`,
  DEFECTO: () => "valor supuesto, todavia no hay datos",
};
const sentido = { IDA: "Ida", VUELTA: "Vuelta" };

// Peajes: lo declarado (mancatos o valor a mano) y, aparte, el respaldo estimado de los sentidos donde el chofer no subio nada ni declaro "sin peaje".
const calculoPeajes = (scoped) => {
  const declarados = [];
  const estimados = [];
  for (const r of scoped) {
    const d = r.peajesDetalle;
    const est = d?.estimado;
    const declarado = (r.peajes ?? 0) - (est?.total ?? 0);
    if (declarado > 0.004) {
      const formula = d?.fuente === "MANCATOS" ? `${plural(d.mancatos.count, "aviso de mancato asignado", "avisos de mancato asignados")}` : d?.fuente === "MANUAL" ? "Cargado a mano en el servicio" : "Cargado en el servicio";
      declarados.push(linea(r, formula, declarado));
    }
    if (est?.total > 0) {
      const partes = est.tramos
        .filter((t) => t.pagos.length)
        .map((t) => `${sentido[t.tramo]}: ${t.pagos.map((p) => `${p.texto} ≈ ${eur(p.eur)} (${(BASE_PRECIO[p.base] ?? BASE_PRECIO.DEFECTO)(p)})`).join(" + ")}`);
      const cubiertos = est.tramos.filter((t) => t.cubierto).map((t) => `${sentido[t.tramo]} ya declarada`);
      estimados.push({
        titulo: tituloServicio(r),
        sub: `${quien(r)} · por ${est.fuente === "GPS" ? "el GPS" : "la ruta planificada"}`,
        formula: [...partes, ...cubiertos].join(" · "),
        monto: est.total,
      });
    }
  }
  const totalDecl = declarados.reduce((s, l) => s + l.monto, 0);
  const totalEst = estimados.reduce((s, l) => s + l.monto, 0);
  return {
    reglas: [
      "Primero cuenta lo declarado: los mancatos que subio el chofer o, si no hay, el valor cargado a mano en el servicio.",
      "Si en un sentido (ida o vuelta) el chofer no subio el mancato ni declaro \"sin peaje\", se estima con los peajes por donde paso el vehiculo (GPS) o por donde pasa su ruta (si no tiene GPS).",
      "El precio estimado es el promedio de los mancatos ya subidos para ese mismo tramo; si todavia no hay, se calcula por distancia. Es una aproximacion.",
      "En cuanto el chofer sube el mancato (o declara que no uso peaje), el estimado de ese sentido desaparece y queda lo declarado.",
    ],
    resumen:
      totalEst > 0
        ? `${eur(totalDecl)} declarado + ${eur(totalEst)} estimado (${plural(estimados.length, "servicio", "servicios")}) = ${eur(totalDecl + totalEst)}`
        : `${plural(declarados.length, "servicio", "servicios")} = ${eur(totalDecl)}`,
    lineas: porMonto(declarados),
    vacio: "En este periodo no hay peajes declarados.",
    extra: estimados.length ? { titulo: `Estimado (${estimados.length}): el chofer no subio el peaje`, lineas: porMonto(estimados), nota: "Suma al total, pero es aproximado." } : null,
    tarifario: true,
  };
};

// Un calculo por fila de costos. Los que dependen del pago real (km, reperibilidad, espera, combustible, Area C) solo existen cuando ya llego.
export const buildCostoCalculos = ({ scoped, pagoReal, areaC, manualFields }) => ({
  ...(pagoReal
    ? {
        km: calculoKm(scoped, pagoReal),
        reperibilidad: calculoReperibilidad(scoped, pagoReal),
        espera: calculoEspera(scoped, pagoReal),
        combustible: calculoCombustible(scoped, pagoReal),
        areaC: calculoAreaC(areaC, pagoReal),
      }
    : {}),
  ...Object.fromEntries(manualFields.map((f) => [f, f === "peajes" ? calculoPeajes(scoped) : calculoManual(f, scoped)])),
});
