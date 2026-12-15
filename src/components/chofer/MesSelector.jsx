import { useT } from "../../i18n/index.jsx";
import { currentMonth, shiftMonth } from "../../lib/finanzas";
import { ChevronLeftIcon, ChevronRightIcon } from "../ui/icons";

// "< DICIEMBRE >": mes que muestra toda la tarjeta. No deja pasar del mes en curso; el año se ve solo si no es el actual.
export const MesSelector = ({ month, onChange }) => {
  const t = useT();
  const isCurrent = month >= currentMonth();
  const year = month.slice(0, 4);
  const showYear = year !== currentMonth().slice(0, 4);
  const arrow =
    "flex h-7 w-7 items-center justify-center rounded-full text-ink-200 transition hover:bg-line/10 active:scale-95 disabled:pointer-events-none disabled:opacity-25";
  return (
    <div className="flex shrink-0 items-center gap-0.5 rounded-full border border-line/15 bg-line/[0.04] px-1 py-0.5">
      <button type="button" aria-label={t("month.prev")} className={arrow} onClick={() => onChange(shiftMonth(month, -1))}>
        <ChevronLeftIcon className="h-4 w-4" />
      </button>
      <span className="min-w-[72px] text-center text-[12.5px] font-semibold uppercase tracking-wide text-ink-50">
        {t(`month.${Number(month.slice(5, 7))}`)}
        {showYear && <span className="ml-1 text-[11px] font-medium text-ink-400">{year}</span>}
      </span>
      <button type="button" aria-label={t("month.next")} className={arrow} disabled={isCurrent} onClick={() => onChange(shiftMonth(month, 1))}>
        <ChevronRightIcon className="h-4 w-4" />
      </button>
    </div>
  );
};
