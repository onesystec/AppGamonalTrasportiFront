import { useState } from "react";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { SheetModal } from "../../components/ui/SheetModal";
import { TextField } from "../../components/ui/TextField";
import { parseApiError } from "../../lib/api";
import { guardarVehiculosClienteRequest } from "../../lib/vehiculosCliente.api";

// Casillas de los vehiculos que puede ver UN usuario cliente o UNA app conectada. De los no marcados no recibe la matricula ni la posicion.
// destino: { tipo: "usuarios" | "apps", id, nombre, vehiculos: [ids] }.
export const VehiculosClienteModal = ({ destino, flota, onClose, onSaved }) => {
  const [marcados, setMarcados] = useState(() => new Set(destino.vehiculos));
  const [busqueda, setBusqueda] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const texto = busqueda.trim().toLowerCase();
  const lista = flota.filter((v) => !texto || `${v.targa} ${v.modelo ?? ""}`.toLowerCase().includes(texto));

  const cambiar = (ids, valor) =>
    setMarcados((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (valor) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  const guardar = async () => {
    setSaving(true);
    setError("");
    try {
      const { vehiculos } = await guardarVehiculosClienteRequest(destino.tipo, destino.id, [...marcados]);
      onSaved(destino, vehiculos);
    } catch (err) {
      setError(parseApiError(err).message);
      setSaving(false);
    }
  };

  return (
    <SheetModal open title={`Vehículos que ve ${destino.nombre}`} onDismiss={onClose}>
      <div className="flex flex-col gap-4">
        <p className="text-[13px] text-ink-400">
          Marca los vehículos que puede ver. De los demás no recibe la matrícula ni la posición; los servicios se siguen viendo.
        </p>
        <Alert>{error}</Alert>
        <TextField id="vc-buscar" label="Buscar" placeholder="Matrícula o modelo" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] text-ink-300">
            {marcados.size} de {flota.length} marcados
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" className="!w-auto px-4 py-2 text-[13px]" onClick={() => cambiar(lista.map((v) => v.id), true)}>
              {texto ? "Marcar los de la búsqueda" : "Marcar todos"}
            </Button>
            <Button variant="ghost" className="!w-auto px-4 py-2 text-[13px]" onClick={() => cambiar(lista.map((v) => v.id), false)}>
              {texto ? "Quitar los de la búsqueda" : "Quitar todos"}
            </Button>
          </div>
        </div>

        <div className="glass-surface rounded-2xl">
          {lista.length === 0 && <p className="px-4 py-4 text-[14px] text-ink-400">Ningún vehículo coincide.</p>}
          {lista.map((v, index) => (
            <label key={v.id} htmlFor={`vc-${v.id}`} className={`flex cursor-pointer items-center gap-3 px-4 py-3 ${index > 0 ? "border-t border-line/10" : ""}`}>
              <input
                id={`vc-${v.id}`}
                type="checkbox"
                checked={marcados.has(v.id)}
                onChange={(e) => cambiar([v.id], e.target.checked)}
                className="h-4 w-4 rounded border-line/20 bg-transparent accent-accent-500"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium text-ink-50">{v.targa}</span>
                <span className="block truncate text-[12px] text-ink-400">
                  {v.modelo}
                  {v.mostrarEnMapa === false ? " · oculto en el mapa: no saldrá en el mapa en vivo" : ""}
                </span>
              </span>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <Button className="!w-auto px-8" loading={saving} onClick={guardar}>
            Guardar
          </Button>
          <Button variant="ghost" className="!w-auto px-6" disabled={saving} onClick={onClose}>
            Cancelar
          </Button>
        </div>
      </div>
    </SheetModal>
  );
};
