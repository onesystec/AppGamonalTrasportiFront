import { api } from "./api";

export const loginRequest = (payload) =>
  api.post("/auth/login", payload).then((res) => res.data.data);

// Cambia un ticket de single sign-on de OneSystec por una sesión real acá, sin
// password — ver AuthContext.jsx.
export const ssoLoginRequest = (ticket) =>
  api.post("/auth/sso", { ticket }).then((res) => res.data.data);

// Cambio de contraseña propio: pide la actual y devuelve un token nuevo (las demás sesiones se cierran en el servidor).
export const changePasswordRequest = (payload) =>
  api.post("/auth/change-password", payload).then((res) => res.data.data);

// Vista de GMNL: cambia el pase firmado por GMNL por una sesion de solo lectura (ver lib/gmnl.js).
export const gmnlLoginRequest = (pase) =>
  api.post("/auth/gmnl", { pase }).then((res) => res.data.data);

export const meRequest = () => api.get("/auth/me").then((res) => res.data.data.user);

export const forgotPasswordRequest = (correoElectronico) =>
  api.post("/auth/forgot-password", { correoElectronico }).then((res) => res.data);

export const resetPasswordRequest = (token, newPassword) =>
  api.post("/auth/reset-password", { token, newPassword }).then((res) => res.data);
