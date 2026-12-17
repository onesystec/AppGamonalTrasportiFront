import clsx from "clsx";

// Aviso de un dato sin completar en Registros.
export const FaltaDato = ({ children, className }) => (
  <span className={clsx("inline-block w-fit max-w-full truncate rounded bg-danger-500/15 px-1.5 py-px text-[11px] font-semibold text-danger-500", className)}>{children}</span>
);
