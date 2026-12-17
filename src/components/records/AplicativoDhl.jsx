import clsx from "clsx";
import { APLICATIVO_LABELS } from "../../lib/constants";

// DHL tiene su propia app: el chofer entra con este numero para ver el servicio.
export const AplicativoDhl = ({ record, className }) => {
  if (record?.spedizzione !== "DHL" || !record.aplicativo) return null;
  return (
    <span className={clsx("inline-flex w-fit items-center rounded-lg bg-warning-500 px-2.5 py-1 text-[13px] font-extrabold uppercase tracking-wide text-black", className)}>
      App DHL: {APLICATIVO_LABELS[record.aplicativo] ?? record.aplicativo}
    </span>
  );
};
