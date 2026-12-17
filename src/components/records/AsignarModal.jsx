import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { SearchableSelect } from "../ui/SearchableSelect";
import { CloseIcon } from "../ui/icons";
import { parseApiError } from "../../lib/api";
import { updateRecordRequest } from "../../lib/records.api";
import { listUsersRequest } from "../../lib/users.api";

// Asignar chofer a un servicio que entro sin el (los que carga el cliente desde su portal). La matricula no se elige: la recibe cuando el chofer acepta.
export const AsignarModal = ({ record, onClose, onSaved }) => {
  const [drivers, setDrivers] = useState(null);
  const [driverId, setDriverId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    listUsersRequest()
      .then((users) => setDrivers(users.filter((u) => u.estado === "ACTIVO")))
      .catch((err) => setError(parseApiError(err).message));
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const guardar = async () => {
    setSaving(true);
    setError("");
    try {
      await updateRecordRequest(record.id, { driverId });
      onSaved();
    } catch (err) {
      setError(parseApiError(err).message);
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Asignar chofer">
      <button type="button" aria-label="Cerrar" onClick={onClose} className="absolute inset-0 bg-backdrop backdrop-blur-sm" />
      <div className="glass-surface relative z-10 max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-background p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[18px] font-semibold text-ink-50">Asignar chofer</h2>
            <p className="mt-0.5 truncate text-[12px] text-ink-300">
              {record.codigo} · {record.destinazione}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg p-1.5 text-ink-300 hover:bg-line/10 hover:text-ink-50">
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
        <Alert>{error}</Alert>
        {!drivers && !error && <p className="py-6 text-center text-[13px] text-ink-300">Cargando…</p>}
        {drivers && (
          <div className="flex flex-col gap-4">
            <SearchableSelect
              id="asignar-chofer"
              label="Chofer"
              placeholder="Escribe para buscar un chofer"
              options={drivers.map((d) => ({ value: d.id, label: `${d.nombre} ${d.apellido}` }))}
              value={driverId}
              onChange={setDriverId}
            />
            <p className="text-[12px] text-ink-400">La matricula se registra sola cuando el chofer acepta el servicio.</p>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <Button variant="ghost" className="!w-auto px-4 py-2.5 text-[14px]" onClick={onClose} disabled={saving}>
                Cancelar
              </Button>
              <Button className="!w-auto px-6 py-2.5 text-[14px]" loading={saving} disabled={!driverId} onClick={guardar}>
                Asignar
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
