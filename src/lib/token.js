import { EN_GMNL, guardarTokenGmnl, leerTokenGmnl } from "./gmnl";

const TOKEN_KEY = "gt_token";

// Dentro de GMNL la sesion es de solo lectura y va aparte (sessionStorage de ese marco), sin tocar la normal.
export const getToken = () => (EN_GMNL ? leerTokenGmnl() : localStorage.getItem(TOKEN_KEY));

export const setToken = (token) => (EN_GMNL ? guardarTokenGmnl(token) : localStorage.setItem(TOKEN_KEY, token));

export const clearToken = () => (EN_GMNL ? guardarTokenGmnl(null) : localStorage.removeItem(TOKEN_KEY));

export const sessionExpiresAt = (token, cargo) => {
  try {
    const encoded = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp, iat } = JSON.parse(atob(encoded));
    const hours = cargo === "CHOFER" ? 2 : ["OWNER", "ADMIN", "RRHH"].includes(cargo) ? 12 : null;
    const expiry = hours === null ? exp : Math.min(exp, iat + hours * 3600);
    return Number.isFinite(expiry) ? expiry * 1000 : null;
  } catch {
    return null;
  }
};
