import { useSyncExternalStore } from "react";

// Pantalla de telefono (el mismo corte que "md" de Tailwind).
const CONSULTA = "(max-width: 767px)";
const suscribir = (avisar) => {
  const consulta = window.matchMedia(CONSULTA);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
};

export const useEsCelular = () => useSyncExternalStore(suscribir, () => window.matchMedia(CONSULTA).matches, () => false);
