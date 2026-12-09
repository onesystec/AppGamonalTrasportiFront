import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Button } from "../ui/Button";
import { formatCurrency } from "../../lib/format";
import { PeajesTarifarioModal } from "./PeajesTarifarioModal";

// Segundo modal de "Costos operativos": explica como se calcula una fila (ver costosCalculo.js): las reglas en palabras simples, un resumen con la cuenta y el
// detalle servicio por servicio. Va encima del modal de desglose (z-50).
const Lineas = ({ lineas, conMonto = true }) => (
  <ul className="flex flex-col gap-1.5">
    {lineas.map((l, i) => (
      <li key={`${l.titulo}-${i}`} className="rounded-xl glass-surface-sm px-3 py-2 text-[12px]">
        <div className="flex items-start justify-between gap-3">
          <span className="min-w-0 font-medium text-ink-50">{l.titulo}</span>
          {conMonto && <span className="shrink-0 text-ink-100">{formatCurrency(l.monto)}</span>}
        </div>
        {l.sub && <p className="mt-0.5 text-[11px] text-ink-400">{l.sub}</p>}
        <p className="mt-1 text-[11px] leading-snug text-ink-300">{l.formula}</p>
      </li>
    ))}
  </ul>
);

export const CostoCalculoModal = ({ titulo, sublabel, monto, calculo, onClose }) => {
  const [verTarifario, setVerTarifario] = useState(false);
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape" || verTarifario) return;
      e.stopImmediatePropagation();
      onClose();
    };
    // En fase de captura, para que Escape cierre solo este modal y no tambien el de abajo.
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose, verTarifario]);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button type="button" aria-label="Cerrar" onClick={onClose} className="absolute inset-0 bg-backdrop backdrop-blur-sm" />
      <div className="glass-surface relative z-10 flex max-h-[88vh] w-full max-w-md flex-col rounded-3xl bg-background p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold text-ink-50">{titulo}</h2>
            <p className="mt-1 text-[13px] text-ink-400">{sublabel}</p>
          </div>
          <span className="shrink-0 text-[17px] font-semibold text-ink-50">{formatCurrency(monto)}</span>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          <h3 className="text-[12px] font-semibold uppercase tracking-wide text-ink-400">Como se calcula</h3>
          <ul className="mt-2 flex list-disc flex-col gap-1 pl-4 text-[13px] leading-snug text-ink-200">
            {calculo.reglas.map((regla) => (
              <li key={regla}>{regla}</li>
            ))}
          </ul>

          <div className="mt-4 rounded-xl bg-accent-500/10 px-3 py-2 text-[13px] font-medium text-ink-50">{calculo.resumen}</div>

          <h3 className="mt-4 text-[12px] font-semibold uppercase tracking-wide text-ink-400">Detalle</h3>
          <div className="mt-2">
            {calculo.lineas.length > 0 ? (
              <Lineas lineas={calculo.lineas} />
            ) : (
              <p className="rounded-xl glass-surface-sm px-3 py-3 text-[12px] text-ink-300">{calculo.vacio ?? "No hay nada para mostrar en este periodo."}</p>
            )}
          </div>

          {calculo.extra && (
            <>
              <h3 className="mt-4 text-[12px] font-semibold uppercase tracking-wide text-accent-400">{calculo.extra.titulo}</h3>
              {calculo.extra.nota && <p className="mt-1 text-[11px] text-ink-400">{calculo.extra.nota}</p>}
              <div className="mt-2">
                <Lineas lineas={calculo.extra.lineas} />
              </div>
            </>
          )}

          {calculo.excluidas && (
            <>
              <h3 className="mt-4 text-[12px] font-semibold uppercase tracking-wide text-warning-500">{calculo.excluidas.titulo}</h3>
              <div className="mt-2">
                <Lineas lineas={calculo.excluidas.lineas} conMonto={calculo.excluidas.monto !== false} />
              </div>
            </>
          )}

          {calculo.tarifario && (
            <button type="button" onClick={() => setVerTarifario(true)} className="mt-3 block text-left text-[13px] font-medium text-accent-400 hover:text-accent-300">
              Ver el tarifario aproximado de peajes &rarr;
            </button>
          )}

          {calculo.enlace && (
            <Link to={calculo.enlace.to} className="mt-3 inline-block text-[13px] font-medium text-accent-400 hover:text-accent-300">
              {calculo.enlace.label} &rarr;
            </Link>
          )}
        </div>

        <Button variant="ghost" className="mt-5" onClick={onClose}>
          Volver
        </Button>
      </div>
      {verTarifario && <PeajesTarifarioModal onClose={() => setVerTarifario(false)} />}
    </div>,
    document.body
  );
};
