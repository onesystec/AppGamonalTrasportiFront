import { useCallback, useEffect, useState } from "react";
import { useLanguage, useT } from "../../i18n/index.jsx";
import { misKmReclamosRequest } from "../../lib/kmReclamo.api";
import { Button } from "../ui/Button";
import { KmDeclararModal } from "./KmDeclararModal";

const fechaHora = (valor, locale) =>
  new Date(valor).toLocaleString(locale, { timeZone: "Europe/Rome", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

// En el inicio del chofer: los servicios anulados o reprogramados de los que falta declarar los km.
export const KmPendientes = ({ onChanged }) => {
  const t = useT();
  const { locale } = useLanguage();
  const [items, setItems] = useState([]);
  const [abierto, setAbierto] = useState(null);

  const cargar = useCallback(() => {
    misKmReclamosRequest()
      .then(setItems)
      .catch(() => {});
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const porDeclarar = items.filter((item) => item.estado === "POR_DECLARAR");

  return (
    <>
      {porDeclarar.map((item) => (
        <div key={item.id} className="glass-surface flex flex-col gap-3 rounded-3xl border border-warning-500/40 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-ink-50">{t(item.tipo === "ANULADO" ? "km.card.cancelled" : "km.card.rescheduled")}</p>
            <p className="truncate text-[13px] text-ink-300">
              {item.shipment || item.codigo} · {item.destinazione}
            </p>
            <p className="text-[12px] text-warning-500">{t("km.card.deadline", { date: fechaHora(item.plazoAt, locale) })}</p>
          </div>
          <Button className="shrink-0 px-5 !py-2 sm:!w-auto" onClick={() => setAbierto(item)}>
            {t("km.card.button")}
          </Button>
        </div>
      ))}
      {abierto && (
        <KmDeclararModal
          item={abierto}
          onDismiss={() => setAbierto(null)}
          onDone={() => {
            setAbierto(null);
            cargar();
            onChanged?.();
          }}
        />
      )}
    </>
  );
};
