import clsx from "clsx";
import { useEffect } from "react";
import { useOverlayAbierto } from "../../context/OverlayContext";

// Modal del chofer: ocupa toda la pantalla, como una vista. Cierra con la X o con Esc. Mientras hay una pantalla abierta encima (un servicio,
// por ejemplo) queda escondido pero montado, asi al volver aparece como estaba. `nested` = se abre encima de otro modal.
export const SheetModal = ({ open, title, count, onDismiss, nested = false, headerExtra = null, children }) => {
  const tapado = useOverlayAbierto();

  useEffect(() => {
    if (!open || tapado) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, tapado, onDismiss]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={clsx("fixed inset-0 flex h-dvh flex-col bg-background", nested ? "z-50" : "z-40", tapado && "invisible")}
    >
      <div className="border-b border-line/10 px-4 pb-3 pt-[calc(0.75rem+var(--sat))] sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3">
          <h2 className="min-w-0 text-[20px] font-semibold leading-tight text-ink-50">
            {title}
            {count > 0 && <span className="ml-2 text-[16px] font-medium text-ink-400">({count})</span>}
          </h2>
          <div className="flex shrink-0 items-center gap-1">
            {headerExtra}
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Cerrar"
              className="-mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[24px] leading-none text-ink-300 transition hover:bg-line/10"
            >
              &times;
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-3xl px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-6">{children}</div>
      </div>
    </div>
  );
};
