import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { parseApiError } from "../../lib/api";
import { formatCurrency } from "../../lib/format";
import { getPeajesTarifarioRequest, getRecalculoPeajesRequest, iniciarRecalculoPeajesRequest } from "../../lib/finanzas.api";
import { useAuth } from "../../context/AuthContext";

// Tarifario aproximado de peajes: primero las tarifas por km oficiales de cada concesionaria (Brebemi, Serravalle, A22, Autostrade per l'Italia...) y, abajo,
// el promedio de lo que costo cada tramo (entrada -> salida) segun los mancatos que ya subieron los choferes, con cuantas
// veces se vio, el minimo y el maximo. Es lo que se usa para estimar los peajes que el chofer no subio. Tambien deja pedir el calculo de los peajes de los
// servicios anteriores (solo el Admin): corre en el servidor y se ve el avance.
const num = (n, d = 1) => Number(n ?? 0).toLocaleString("es-AR", { maximumFractionDigits: d });

export const PeajesTarifarioModal = ({ onClose }) => {
  const { user } = useAuth();
  const puedeRecalcular = ["OWNER", "RRHH"].includes(user?.cargo);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [recalculo, setRecalculo] = useState(null);
  const [verTodos, setVerTodos] = useState(false);

  const cargar = useCallback(
    (refrescar = false) =>
      getPeajesTarifarioRequest({ refrescar })
        .then((d) => {
          setData(d);
          setRecalculo(d.recalculo);
        })
        .catch((err) => setError(parseApiError(err).message)),
    []
  );

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  // Mientras el servidor calcula, se mira el avance cada pocos segundos.
  useEffect(() => {
    if (!recalculo?.enCurso) return undefined;
    const id = setInterval(() => {
      getRecalculoPeajesRequest()
        .then((r) => {
          setRecalculo(r);
          if (!r.enCurso) cargar(true);
        })
        .catch(() => {});
    }, 5000);
    return () => clearInterval(id);
  }, [recalculo?.enCurso, cargar]);

  const iniciar = async () => {
    setError("");
    try {
      setRecalculo(await iniciarRecalculoPeajesRequest());
    } catch (err) {
      setError(parseApiError(err).message);
    }
  };

  const tramos = data?.tramos ?? [];
  const visibles = verTodos ? tramos : tramos.slice(0, 15);

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <button type="button" aria-label="Cerrar" onClick={onClose} className="absolute inset-0 bg-backdrop backdrop-blur-sm" />
      <div className="glass-surface relative z-10 flex max-h-[88vh] w-full max-w-md flex-col rounded-3xl bg-background p-6">
        <h2 className="text-[17px] font-semibold text-ink-50">Tarifario aproximado de peajes</h2>
        <p className="mt-1 text-[13px] text-ink-400">Cada autopista tiene su precio por km (oficial, de cada concesionaria). Si un tramo ya se vio en mancatos de los choferes, manda ese promedio real.</p>

        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          {error && <Alert variant="error">{error}</Alert>}
          {!data && !error && <p className="text-[13px] text-ink-300">Cargando...</p>}
          {data && (
            <>
              <div className="rounded-xl bg-accent-500/10 px-3 py-2 text-[12px] leading-snug text-ink-100">
                {data.usadas} de {data.observaciones} sentidos con mancatos sirvieron para aprender precios.
                {data.unico?.global && <> Barrera unica: {formatCurrency(data.unico.global.v)} en promedio.</>}
              </div>

              <h3 className="mt-4 text-[12px] font-semibold uppercase tracking-wide text-ink-400">Precio por km de cada concesionaria</h3>
              <p className="mt-1 text-[11px] leading-snug text-ink-400">
                Con IVA. Clase A: furgoncitos y autos (menos de 1,30 m de alto en el eje delantero). Clase B: furgones altos (H1, H2, casonato). Los km se estiman en
                linea recta entre las dos casetas, por eso el importe es aproximado.
              </p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {(data.oficiales ?? []).map((o) => (
                  <li key={o.clave} className="rounded-xl glass-surface-sm px-3 py-2 text-[12px]">
                    <div className="flex items-start justify-between gap-3">
                      <span className="min-w-0 font-medium text-ink-50">{o.nombre}</span>
                      <span className="shrink-0 text-ink-100">
                        {o.fijo != null ? `${formatCurrency(o.fijo)} fijo por barrera` : `A ${num(o.A * 100, 2)} · B ${num(o.B * 100, 2)} c€/km`}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-ink-400">
                      {o.montanaA ? `Montana: A ${num(o.montanaA * 100, 2)} · B ${num(o.montanaB * 100, 2)}. ` : ""}
                      {o.fuente}
                      {o.verificado ? "" : " · APROXIMADO, SIN CONFIRMAR"}
                    </p>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[11px] leading-snug text-ink-400">Las casetas sin concesionaria identificada usan la tarifa de Autostrade per l'Italia como referencia.</p>

              <h3 className="mt-4 text-[12px] font-semibold uppercase tracking-wide text-ink-400">Tramos vistos ({tramos.length})</h3>
              {tramos.length === 0 ? (
                <p className="mt-2 rounded-xl glass-surface-sm px-3 py-3 text-[12px] text-ink-300">Todavia no hay tramos con historial: se estima con la tarifa por km de la concesionaria.</p>
              ) : (
                <ul className="mt-2 flex flex-col gap-1.5">
                  {visibles.map((t) => (
                    <li key={t.k} className="rounded-xl glass-surface-sm px-3 py-2 text-[12px]">
                      <div className="flex items-start justify-between gap-3">
                        <span className="min-w-0 font-medium text-ink-50">{t.tramo}</span>
                        <span className="shrink-0 text-ink-100">{formatCurrency(t.prom)}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-ink-400">
                        {t.n} {t.n === 1 ? "vez" : "veces"} · entre {formatCurrency(t.min)} y {formatCurrency(t.max)}
                        {t.n < 2 ? " · todavia no se usa (hace falta ver el tramo 2 veces)" : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              {tramos.length > 15 && (
                <button type="button" onClick={() => setVerTodos((v) => !v)} className="mt-2 text-[12px] font-medium text-accent-400 hover:text-accent-300">
                  {verTodos ? "Ver menos" : `Ver los ${tramos.length} tramos`}
                </button>
              )}

              {puedeRecalcular && (
                <div className="mt-5 rounded-xl glass-surface-sm px-3 py-3">
                  <h3 className="text-[12px] font-semibold uppercase tracking-wide text-ink-400">Peajes de servicios anteriores</h3>
                  <p className="mt-1 text-[12px] leading-snug text-ink-300">
                    Los servicios nuevos se calculan solos. Para los de octubre en adelante que todavia no tienen sus peajes detectados, se puede pedir el calculo: el
                    servidor los hace de a uno, en segundo plano, y puede tardar un buen rato.
                  </p>
                  {recalculo?.enCurso ? (
                    <p className="mt-2 text-[12px] font-medium text-ink-50">
                      Calculando... {num(recalculo.hechos, 0)} de {num(recalculo.total, 0)} servicios
                    </p>
                  ) : (
                    <>
                      {recalculo?.terminadoAt && (
                        <p className="mt-2 text-[12px] text-ink-300">
                          Ultimo calculo: {num(recalculo.hechos, 0)} servicios{recalculo.errores ? `, ${recalculo.errores} con error` : ""}.
                        </p>
                      )}
                      <Button className="mt-2" variant="ghost" onClick={iniciar}>
                        Calcular peajes de servicios anteriores
                      </Button>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <Button variant="ghost" className="mt-5" onClick={onClose}>
          Volver
        </Button>
      </div>
    </div>,
    document.body
  );
};
