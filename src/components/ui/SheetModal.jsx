import clsx from "clsx";
import { useEffect } from "react";

// Modal del chofer: hoja que sube desde abajo en el celular y se centra en pantallas grandes. Cierra con la X, tocando
// afuera o con Esc. `nested` = se abre encima de otro modal. Los links de adentro abren pantallas que quedan por debajo (z-30), asi que cierra el modal antes de navegar.
export const SheetModal = ({ open, title, count, onDismiss, wide = false, nested = false, headerExtra = null, children }) => {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onDismiss]);

  if (!open) return null;

  return (
    <div className={clsx("fixed inset-0 flex items-end justify-center sm:items-center sm:p-4", nested ? "z-50" : "z-40")}>
      <button type="button" aria-label="Cerrar" onClick={onDismiss} className="absolute inset-0 bg-backdrop backdrop-blur-sm" />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClickCapture={(e) => {
          if (e.target.closest?.("a")) onDismiss();
        }}
        className={clsx(
          "glass-surface relative z-10 flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-background pb-[calc(1rem+env(safe-area-inset-bottom))] sm:rounded-3xl sm:pb-0",
          wide ? "max-w-2xl" : "max-w-lg"
        )}
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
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
              className="-mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[20px] leading-none text-ink-300 transition hover:bg-line/10"
            >
              &times;
            </button>
          </div>
        </div>

        <div className="overflow-y-auto px-5 pb-5 pt-4 sm:px-6 sm:pb-6">{children}</div>
      </div>
    </div>
  );
};
