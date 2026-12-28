import { useEffect, useState } from "react";
import { Alert } from "../ui/Alert";
import { GlassCard } from "../ui/GlassCard";
import { FingerprintIcon } from "../ui/icons";
import { parseApiError } from "../../lib/api";
import { listarDispositivosUsuarioRequest, revocarDispositivosUsuarioRequest } from "../../lib/auth.api";
import { formatDate } from "../../lib/format";

// Admin (y Responsable, sobre choferes): moviles donde esta persona entra con huella / Face ID / PIN, y un boton para cortarlos todos (movil perdido,
// persona que deja la empresa...). Cambiar su contrasena o desactivar la cuenta tambien los corta.
export const AccesosHuellaCard = ({ userId }) => {
  const [dispositivos, setDispositivos] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let vivo = true;
    listarDispositivosUsuarioRequest(userId)
      .then((lista) => vivo && setDispositivos(lista))
      .catch(() => vivo && setDispositivos([]));
    return () => {
      vivo = false;
    };
  }, [userId]);

  if (!dispositivos?.length) return null;

  const cortar = async () => {
    setOcupado(true);
    setError("");
    try {
      await revocarDispositivosUsuarioRequest(userId);
      setDispositivos([]);
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <GlassCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <FingerprintIcon className="mt-0.5 h-5 w-5 shrink-0 text-ink-300" />
          <div>
            <h2 className="text-[17px] font-medium text-ink-50">Acceso con huella</h2>
            <p className="mt-1 text-[13px] text-ink-400">Dispositivos donde entra sin contraseña.</p>
          </div>
        </div>
        <button
          type="button"
          disabled={ocupado}
          onClick={cortar}
          className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-danger-500 hover:bg-danger-500/10 disabled:opacity-50"
        >
          Quitar todos
        </button>
      </div>
      <Alert>{error}</Alert>
      <ul className="mt-3 divide-y divide-line/10 rounded-xl glass-surface-sm">
        {dispositivos.map((d) => (
          <li key={d.id} className="px-4 py-2.5">
            <p className="text-[14px] text-ink-50">{d.nombre}</p>
            <p className="text-[12px] text-ink-400">
              Activado {formatDate(d.creadoEn)} · último uso {formatDate(d.ultimoUso)}
            </p>
          </li>
        ))}
      </ul>
    </GlassCard>
  );
};
