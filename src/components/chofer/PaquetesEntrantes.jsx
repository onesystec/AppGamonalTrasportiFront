import { useCallback, useEffect, useState } from "react";
import { useT } from "../../i18n/index.jsx";
import { listPasesEntrantesRequest } from "../../lib/pases.api";
import { Button } from "../ui/Button";
import { ChevronRightIcon, PackageCheckIcon } from "../ui/icons";
import { RecibirPaqueteModal } from "./RecibirPaqueteModal";

const CADA_MS = 30000;

// Los paquetes que otro chofer quiere pasarme y el boton para recibir uno con su QR o numero.
export const PaquetesEntrantes = ({ onChanged }) => {
  const t = useT();
  const [entrantes, setEntrantes] = useState([]);
  // null = cerrado; {} = con QR o numero; { entrante } = el que me ofrecieron.
  const [recibir, setRecibir] = useState(null);

  const cargar = useCallback(() => {
    listPasesEntrantesRequest()
      .then(setEntrantes)
      .catch(() => {});
  }, []);

  useEffect(() => {
    cargar();
    const id = setInterval(cargar, CADA_MS);
    return () => clearInterval(id);
  }, [cargar]);

  return (
    <>
      {entrantes.map((e) => (
        <div key={e.id} className="glass-surface flex items-center justify-between gap-3 rounded-3xl border border-warning-500/40 p-4">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-ink-50">{t("pase.incoming", { name: e.de })}</p>
            <p className="truncate text-[13px] text-ink-300">
              {e.codigo} · {e.lugar}
            </p>
          </div>
          <Button className="!w-auto shrink-0 px-5 !py-2" onClick={() => setRecibir({ entrante: e })}>
            {t("pase.view")}
          </Button>
        </div>
      ))}

      <button
        type="button"
        onClick={() => setRecibir({})}
        className="glass-surface flex w-full items-center gap-3 rounded-3xl border border-line/10 p-4 text-left transition hover:bg-line/10 active:scale-[0.99] focus:outline-none focus-visible:ring-4 focus-visible:ring-line/20"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-brand">
          <PackageCheckIcon className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-ink-50">{t("pase.receive")}</span>
          <span className="block text-[12px] text-ink-400">{t("pase.receiveHint")}</span>
        </span>
        <ChevronRightIcon className="h-5 w-5 shrink-0 text-ink-400" />
      </button>

      {recibir && (
        <RecibirPaqueteModal
          entrante={recibir.entrante}
          onDismiss={() => setRecibir(null)}
          onDone={() => {
            setRecibir(null);
            cargar();
            onChanged();
          }}
        />
      )}
    </>
  );
};
