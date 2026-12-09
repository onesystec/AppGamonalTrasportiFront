import { useCallback, useEffect, useState } from "react";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { FingerprintIcon, KeyIcon } from "../ui/icons";
import { PasswordField } from "../ui/PasswordField";
import { useAuth } from "../../context/AuthContext";
import { parseApiError } from "../../lib/api";
import { activarDispositivoRequest, listarDispositivosRequest, revocarDispositivoRequest } from "../../lib/auth.api";
import {
  borrarHuella,
  confirmarIdentidad,
  esCancelacion,
  estadoHuella,
  guardarHuella,
  huellaIdLocal,
  huellaSoportada,
  nombreDispositivo,
} from "../../lib/dispositivo";
import { formatDate } from "../../lib/format";

// Acceso con huella / Face ID / PIN: activarlo o quitarlo en este movil y ver (y quitar) los demas dispositivos de la cuenta.
export const AccesoHuellaBlock = () => {
  const { realUser } = useAuth();
  const [estado, setEstado] = useState({ disponible: false, metodo: null });
  const [dispositivos, setDispositivos] = useState([]);
  const [idLocal, setIdLocal] = useState(huellaIdLocal);
  const [pidiendoClave, setPidiendoClave] = useState(false);
  const [password, setPassword] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  const cargar = useCallback(() => {
    listarDispositivosRequest()
      .then((lista) => {
        setDispositivos(lista);
        // Quitado desde otro lado (otro movil o el Admin): se limpia tambien aca.
        const local = huellaIdLocal();
        if (local && !lista.some((d) => d.id === local)) {
          borrarHuella();
          setIdLocal(null);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    estadoHuella().then(setEstado);
    cargar();
  }, [cargar]);

  const activar = async () => {
    setError("");
    setOcupado(true);
    try {
      await confirmarIdentidad();
      const { dispositivo, token } = await activarDispositivoRequest({ password, nombre: nombreDispositivo() });
      await guardarHuella({ id: dispositivo.id, token }, realUser?.nombre);
      setIdLocal(dispositivo.id);
      setPidiendoClave(false);
      setPassword("");
      cargar();
    } catch (err) {
      if (!esCancelacion(err)) setError(err?.response ? parseApiError(err).message : "No se pudo activar en este dispositivo.");
    } finally {
      setOcupado(false);
    }
  };

  const quitar = async (id) => {
    setError("");
    setOcupado(true);
    try {
      await revocarDispositivoRequest(id);
      if (id === idLocal) {
        await borrarHuella();
        setIdLocal(null);
      }
      cargar();
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setOcupado(false);
    }
  };

  if (!huellaSoportada() && dispositivos.length === 0) return null;
  const activoAca = Boolean(idLocal && dispositivos.some((d) => d.id === idLocal));

  return (
    <div>
      <div className="flex items-start gap-3">
        <FingerprintIcon className="mt-0.5 h-5 w-5 shrink-0 text-ink-300" />
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-medium text-ink-50">Acceso con huella, Face ID o PIN</p>
          <p className="mt-0.5 text-[12px] text-ink-400">
            Cuando se cierre tu sesión, vuelves a entrar sin escribir la contraseña. Tu contraseña no se guarda en el móvil.
          </p>
        </div>
      </div>

      <div className="mt-3 space-y-3">
        <Alert>{error}</Alert>

        {estado.disponible && !activoAca && !pidiendoClave && (
          <Button variant="ghost" onClick={() => setPidiendoClave(true)}>
            <FingerprintIcon />
            Activar {estado.metodo} en este dispositivo
          </Button>
        )}

        {pidiendoClave && (
          <div className="space-y-3 rounded-xl glass-surface-sm p-3">
            <PasswordField
              id="huella-password"
              label="Confirma con tu contraseña"
              icon={KeyIcon}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className="flex gap-2">
              <Button variant="ghost" disabled={ocupado} onClick={() => setPidiendoClave(false)}>
                Cancelar
              </Button>
              <Button loading={ocupado} disabled={!password} onClick={activar}>
                Activar
              </Button>
            </div>
          </div>
        )}

        {dispositivos.length > 0 && (
          <ul className="divide-y divide-line/10 rounded-xl glass-surface-sm">
            {dispositivos.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-ink-50">
                    {d.nombre}
                    {d.id === idLocal && <span className="ml-2 text-[11px] font-semibold text-success-500">Este dispositivo</span>}
                  </p>
                  <p className="text-[11px] text-ink-400">
                    Último uso {formatDate(d.ultimoUso)} · vence como tarde el {formatDate(d.expiraEn)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => quitar(d.id)}
                  className="shrink-0 rounded-lg px-2.5 py-1 text-[12px] font-medium text-danger-500 hover:bg-danger-500/10 disabled:opacity-50"
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
