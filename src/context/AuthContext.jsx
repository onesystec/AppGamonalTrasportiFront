import { clearConfirmacionVehiculo } from "../lib/confirmacionVehiculo";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AUTH_LOGOUT_EVENT, parseApiError, setApiDriverMode } from "../lib/api";
import { accesoDispositivoRequest, gmnlLoginRequest, loginRequest, meRequest, ssoLoginRequest } from "../lib/auth.api";
import { EN_GMNL, PASE_GMNL } from "../lib/gmnl";
import { borrarHuella, esCancelacion, guardarHuella, leerHuella } from "../lib/dispositivo";
import { rememberChoferView } from "../lib/choferTips";
import { startVisibleInterval } from "../lib/polling";
import { clearToken, getToken, sessionExpiresAt, setToken } from "../lib/token";

const AuthContext = createContext(null);

// Cada cuanto se vuelve a leer el usuario mientras la app esta a la vista, y el minimo entre dos lecturas.
const REFRESH_INTERVAL_MS = 60_000;
const REFRESH_MIN_GAP_MS = 15_000;
// Lo que cambia la vista o los permisos: si ninguno cambio no se toca el estado (evita renders de mas).
const ACCESS_FIELDS = ["cargo", "estado", "responsableTipo", "area", "nivelChofer", "areasPermitidas", "vehiculoAsignadoId", "clienteId", "clienteAreas", "clienteModulos", "rrhhVeServicios"];
const accessChanged = (a, b) => ACCESS_FIELDS.some((key) => JSON.stringify(a?.[key]) !== JSON.stringify(b?.[key]));

const DRIVER_MODE_KEY = "gamonal-driver-mode";
const readDriverModePref = () => {
  try {
    return localStorage.getItem(DRIVER_MODE_KEY) === "1";
  } catch {
    return false;
  }
};
// Antes del primer pedido se restablece la preferencia del modo chofer.
setApiDriverMode(readDriverModePref());

export const AuthProvider = ({ children }) => {
  const [realUser, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  const hydrate = useCallback(async () => {
    if (!getToken()) {
      setInitializing(false);
      return;
    }
    try {
      const me = await meRequest();
      setUser(me);
    } catch {
      clearToken();
      setUser(null);
    } finally {
      setInitializing(false);
    }
  }, []);

  useEffect(() => {
    // Vista de GMNL: el pase firmado por GMNL abre una sesion de solo lectura (sin contrasena).
    if (EN_GMNL && PASE_GMNL) {
      (async () => {
        try {
          const { user: gmnlUser, accessToken } = await gmnlLoginRequest(PASE_GMNL);
          setToken(accessToken);
          setUser(gmnlUser);
        } catch {
          clearToken();
          setUser(null);
        } finally {
          window.history.replaceState({}, "", "/");
          setInitializing(false);
        }
      })();
      return;
    }

    // Llegó desde el portal de OneSystec con un ticket de un solo uso
    // (?sso=...): lo cambiamos por una sesión real acá, sin pedir password.
    const params = new URLSearchParams(window.location.search);
    const ticket = params.get("sso");
    if (!ticket) {
      hydrate();
      return;
    }

    (async () => {
      try {
        const { user: ssoUser, accessToken } = await ssoLoginRequest(ticket);
        setToken(accessToken);
        setUser(ssoUser);
      } catch {
        clearToken();
        setUser(null);
      } finally {
        params.delete("sso");
        const rest = params.toString();
        window.history.replaceState({}, "", window.location.pathname + (rest ? `?${rest}` : ""));
        setInitializing(false);
      }
    })();
  }, [hydrate]);

  // El rol lo cambia otra persona (el Admin) y el servidor ya lo aplica en el siguiente pedido, pero esta
  // pantalla lo cargo al abrir. Se vuelve a leer al volver a la app y cada minuto mientras esta a la vista, y
  // la vista (menu, inicio, permisos) se rearma sola porque todo sale de este usuario.
  const lastRefreshRef = useRef(0);
  const refreshUser = useCallback(async ({ force = false } = {}) => {
    const token = getToken();
    if (!token) return;
    const now = Date.now();
    if (!force && now - lastRefreshRef.current < REFRESH_MIN_GAP_MS) return;
    lastRefreshRef.current = now;
    try {
      const me = await meRequest();
      if (getToken() === token) {
        setUser((prev) => (prev && prev.id === me.id && !accessChanged(prev, me) ? prev : me));
      }
    } catch {
      // Sin red o servidor dormido: se reintenta en la siguiente vuelta. Un 401 ya cierra la sesion en api.js.
    }
  }, []);

  useEffect(() => {
    if (!realUser?.id) return undefined;
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshUser();
    };
    // Se repite cada minuto solo mientras alguien usa la pantalla (si no, una pestana olvidada abierta mantiene despierta la base: Neon cobra por hora despierta).
    const stopPolling = startVisibleInterval(() => refreshUser(), REFRESH_INTERVAL_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      stopPolling();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [realUser?.id, refreshUser]);

  useEffect(() => {
    const handleForcedLogout = () => setUser(null);
    window.addEventListener(AUTH_LOGOUT_EVENT, handleForcedLogout);
    return () => window.removeEventListener(AUTH_LOGOUT_EVENT, handleForcedLogout);
  }, []);

  // diferir: la sesion ya queda guardada pero la app no entra hasta llamar a completar() (el login ofrece antes activar la huella;
  // con el usuario puesto, GuestRoute saltaria al inicio sin mostrar la oferta).
  const login = useCallback(async (credentials, { diferir = false } = {}) => {
    try {
      const { user: loggedUser, token } = await loginRequest(credentials);
      setToken(token);
      const completar = () => setUser(loggedUser);
      if (!diferir) completar();
      return { ok: true, user: loggedUser, completar };
    } catch (error) {
      return { ok: false, error: parseApiError(error) };
    }
  }, []);

  // Acceso con huella / Face ID / PIN: el movil comprueba a la persona, entrega el token del dispositivo y el servidor da una sesion
  // normal y un token nuevo (rota en cada uso). Si el servidor ya no lo acepta (vencido, contrasena cambiada...) se borra del movil.
  const loginConHuella = useCallback(async () => {
    let guardado;
    try {
      guardado = await leerHuella();
    } catch (error) {
      return { ok: false, cancelado: esCancelacion(error), error: { message: esCancelacion(error) ? "" : "No se pudo comprobar tu identidad en este dispositivo." } };
    }
    if (!guardado) {
      await borrarHuella();
      return { ok: false, error: { message: "El acceso con huella ya no está activo en este dispositivo. Inicia sesión con tu contraseña." } };
    }
    try {
      const { user: loggedUser, token, dispositivo } = await accesoDispositivoRequest({ dispositivoId: guardado.id, token: guardado.token });
      await guardarHuella(dispositivo, loggedUser.nombre);
      setToken(token);
      setUser(loggedUser);
      return { ok: true };
    } catch (error) {
      const status = error.response?.status;
      if (status === 401 || status === 403) await borrarHuella();
      return { ok: false, error: parseApiError(error) };
    }
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
  }, []);

  useEffect(() => {
    if (!realUser?.id) return undefined;
    let timer;
    const checkExpiration = () => {
      window.clearTimeout(timer);
      const expiresAt = sessionExpiresAt(getToken(), realUser.cargo);
      if (expiresAt === null) return;
      const remaining = expiresAt - Date.now();
      if (remaining <= 0) logout();
      else timer = window.setTimeout(checkExpiration, Math.min(remaining, 2 ** 31 - 1));
    };
    checkExpiration();
    document.addEventListener("visibilitychange", checkExpiration);
    window.addEventListener("focus", checkExpiration);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", checkExpiration);
      window.removeEventListener("focus", checkExpiration);
    };
  }, [realUser?.id, realUser?.cargo, logout]);

  // Modo chofer para la oficina. Con el switch activo ven la app como un chofer (menu, inicio,
  // permisos). El cambio es siempre manual y se recuerda en este dispositivo. El usuario real no se toca: el
  // servidor sigue viendo su cargo de siempre.
  const canUseDriverMode = ["OWNER", "ADMIN", "RRHH"].includes(realUser?.cargo);
  const [driverModePref, setDriverModePref] = useState(readDriverModePref);
  const driverMode = canUseDriverMode && driverModePref;

  const setDriverMode = useCallback((next) => {
    clearConfirmacionVehiculo();
    setApiDriverMode(next);
    setDriverModePref(Boolean(next));
    try {
      if (next) localStorage.setItem(DRIVER_MODE_KEY, "1");
      else localStorage.removeItem(DRIVER_MODE_KEY);
    } catch {
      // Sin almacenamiento (navegacion privada): el modo vale solo mientras la app esta abierta.
    }
  }, []);

  // Lo que ve el resto de la app: el usuario real, o el mismo usuario como CHOFER mientras el modo esta activo.
  const user = useMemo(
    () => (driverMode && realUser ? { ...realUser, cargo: "CHOFER", areasPermitidas: [], responsableTipo: null } : realUser),
    [driverMode, realUser]
  );

  // Se recuerda si la vista es la del chofer, para mostrarle consejos en la pantalla de carga de la proxima apertura (antes de saber quien es).
  useEffect(() => {
    if (!initializing) rememberChoferView(user?.cargo === "CHOFER");
  }, [user?.cargo, initializing]);

  const value = useMemo(
    () => ({
      user,
      realUser,
      canUseDriverMode,
      driverMode,
      setDriverMode,
      isAuthenticated: Boolean(realUser),
      initializing,
      login,
      loginConHuella,
      logout,
      setUser,
      refreshUser,
    }),
    [user, realUser, canUseDriverMode, driverMode, setDriverMode, initializing, login, loginConHuella, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de un AuthProvider");
  return ctx;
};
