import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "../../i18n";
import { getPruebasPendientesRequest } from "../../lib/records.api";
import { RicezioneStep } from "../horas/RicezioneStep";

// En un viaje compacto cada destinatario firma en su puerta, no al final del viaje: un boton por cada parada DHL que todavia no tiene firma.
export const FirmasDelViaje = ({ recordId }) => {
  const t = useT();
  const [pendientes, setPendientes] = useState([]);
  const [abierta, setAbierta] = useState(null);

  // Al cerrar la ventana de firma se vuelve a preguntar que falta.
  useEffect(() => {
    if (abierta) return undefined;
    let cancelled = false;
    getPruebasPendientesRequest(recordId)
      .then((lista) => !cancelled && setPendientes(lista))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [recordId, abierta]);

  return (
    <>
      {pendientes.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => setAbierta(p)}
          className="rounded-full border border-accent-500/40 px-4 py-2.5 text-left text-[13px] font-semibold text-accent-300 hover:bg-accent-500/10"
        >
          {t("ricezione.stopButton", { codigo: p.codigo })}
        </button>
      ))}
      {abierta &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-end justify-center bg-backdrop backdrop-blur-sm sm:items-center sm:p-4">
            <div className="glass-surface max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-background p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:rounded-3xl sm:p-6">
              <RicezioneStep pendiente={abierta} onClose={() => setAbierta(null)} onSaved={() => setAbierta(null)} />
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
