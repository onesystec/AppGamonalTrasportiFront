import { useEffect, useState } from "react";
import { parseApiError } from "../../lib/api";
import { updateRecordRequest } from "../../lib/records.api";
import { listUsersRequest } from "../../lib/users.api";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { SearchableSelect } from "../ui/SearchableSelect";
import { SheetModal } from "../ui/SheetModal";
import { TextField } from "../ui/TextField";

// La oficina pasa a otro chofer un servicio que quedo como terminado sin estar entregado: se crea el segundo tramo (ver TraspasoOfService).
export const PasarChoferModal = ({ record, onDismiss, onDone }) => {
  const [drivers, setDrivers] = useState([]);
  const [driverId, setDriverId] = useState("");
  const [lugar, setLugar] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    listUsersRequest()
      .then((users) => setDrivers(users.filter((u) => u.estado === "ACTIVO" && u.cargo === "CHOFER" && u.id !== record.driver?.id && u.nombre !== "Sin asignar")))
      .catch((err) => setError(parseApiError(err).message));
  }, [record.driver?.id]);

  const guardar = async () => {
    setSaving(true);
    setError("");
    try {
      await updateRecordRequest(record.id, { choferRelevoId: driverId, traspasoLugar: lugar.trim() || null });
      onDone();
    } catch (err) {
      setError(parseApiError(err).message);
      setSaving(false);
    }
  };

  return (
    <SheetModal open nested title="Pasar a otro chofer" onDismiss={onDismiss}>
      <div className="flex flex-col gap-4">
        <p className="text-[13px] text-ink-300">
          {record.shipment || record.codigo} · {record.destinazione}
        </p>
        <Alert>{error}</Alert>
        <SearchableSelect
          id="pasar-chofer"
          label="Chofer que lo va a entregar"
          placeholder="Escribe para buscar un chofer"
          options={drivers.map((d) => ({ value: d.id, label: `${d.nombre} ${d.apellido}` }))}
          value={driverId}
          onChange={setDriverId}
        />
        <TextField id="pasar-lugar" label="Lugar donde recoge el paquete (para los km)" value={lugar} onChange={(e) => setLugar(e.target.value)} />
        <p className="text-[12px] text-ink-400">El cliente lo vuelve a ver «en consegna» hasta que este chofer lo entregue.</p>
        <Button loading={saving} disabled={!driverId} onClick={() => void guardar()}>
          Pasar servicio
        </Button>
      </div>
    </SheetModal>
  );
};
