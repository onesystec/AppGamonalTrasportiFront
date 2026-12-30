import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "../../i18n";
import { parseApiError } from "../../lib/api";
import { getPruebasPendientesRequest, guardarPruebaRequest } from "../../lib/records.api";
import { datosRicezione, RICEZIONE_VACIA, RicezioneCampos, ricezioneLista } from "../horas/RicezioneCampos";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";

const Dialogo = ({ pendiente, onClose }) => {
  const t = useT();
  const [valor, setValor] = useState(RICEZIONE_VACIA);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const guardar = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await guardarPruebaRequest(pendiente.id, datosRicezione(valor));
      onClose();
    } catch (err) {
      setError(parseApiError(err).message);
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-backdrop backdrop-blur-sm sm:items-center sm:p-4">
      <form
        onSubmit={guardar}
        autoComplete="off"
        className="glass-surface flex max-h-[92dvh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-t-3xl bg-background p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:rounded-3xl sm:p-6"
      >
        <Alert>{error}</Alert>
        <RicezioneCampos pendiente={pendiente} valor={valor} onChange={setValor} />
        <Button type="submit" loading={saving} disabled={!ricezioneLista(valor)}>
          {t("ricezione.confirm")}
        </Button>
        <button type="button" disabled={saving} onClick={onClose} className="py-1 text-[13px] font-medium text-ink-300">
          {t("ricezione.cancel")}
        </button>
      </form>
    </div>,
    document.body
  );
};

// En un viaje compacto cada parada tiene su destinatario: el chofer anota quien firmo en cada puerta, no al final del viaje.
export const ReceptoresDelViaje = ({ recordId }) => {
  const t = useT();
  const [pendientes, setPendientes] = useState([]);
  const [abierta, setAbierta] = useState(null);

  // Al cerrar la ventana se vuelve a preguntar que falta.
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
      {abierta && <Dialogo pendiente={abierta} onClose={() => setAbierta(null)} />}
    </>
  );
};
