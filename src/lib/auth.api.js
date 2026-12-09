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

// Acceso con huella / Face ID / PIN del dispositivo (ver lib/dispositivo.js).
export const activarDispositivoRequest = (payload) =>
  api.post("/auth/dispositivos", payload).then((res) => res.data.data);

export const accesoDispositivoRequest = (payload) =>
  api.post("/auth/dispositivo/acceso", payload).then((res) => res.data.data);

export const listarDispositivosRequest = () => api.get("/auth/dispositivos").then((res) => res.data.data.dispositivos);

export const revocarDispositivoRequest = (id) => api.delete(`/auth/dispositivos/${id}`);

// Solo el Admin: accesos con huella de otra persona.
export const listarDispositivosUsuarioRequest = (userId) =>
  api.get(`/users/${userId}/dispositivos`).then((res) => res.data.data.dispositivos);

export const revocarDispositivosUsuarioRequest = (userId) =>
  api.delete(`/users/${userId}/dispositivos`).then((res) => res.data.data.revocados);
