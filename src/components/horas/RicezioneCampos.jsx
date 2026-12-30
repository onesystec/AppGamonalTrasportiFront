import { useT } from "../../i18n";
import { TextField } from "../ui/TextField";

const MOTIVOS = ["CONCIERGE", "ABSENT", "REFUSED", "OTHER"];

export const RICEZIONE_VACIA = { nombre: "", sinFirma: false, motivo: "" };
// Nombre y apellido; si nadie firmo, el motivo.
export const ricezioneLista = (valor = RICEZIONE_VACIA) =>
  valor.sinFirma ? Boolean(valor.motivo) : valor.nombre.trim().split(/\s+/).filter(Boolean).length >= 2;
export const datosRicezione = (valor) => ({ recibidoPor: valor.nombre.trim(), ...(valor.sinFirma ? { motivo: valor.motivo } : {}) });

// Quien firmo la bolla de entrega (DHL lo exige). El nombre es un dato personal: no se guarda en el telefono ni se registra.
export const RicezioneCampos = ({ pendiente, valor = RICEZIONE_VACIA, onChange, conCodigo = true }) => {
  const t = useT();
  const set = (cambios) => onChange({ ...valor, ...cambios });

  return (
    <div className="rounded-2xl border border-line/10 bg-line/[0.03] p-4">
      {conCodigo && (
        <p className="mb-3 text-[13px] text-ink-300">
          {pendiente.codigo} &middot; {pendiente.destinazione}
        </p>
      )}

      {valor.sinFirma && (
        <fieldset className="mb-3 flex flex-col gap-2">
          <legend className="mb-2 text-[14px] font-semibold text-ink-50">{t("ricezione.noOneTitle")}</legend>
          {MOTIVOS.map((motivo) => (
            <label key={motivo} className="flex cursor-pointer items-center gap-3 rounded-xl bg-line/[0.05] px-4 py-3 text-[15px] text-ink-50">
              <input type="radio" name={`motivo-${pendiente.id}`} checked={valor.motivo === motivo} onChange={() => set({ motivo })} />
              {t(`ricezione.reason.${motivo}`)}
            </label>
          ))}
        </fieldset>
      )}

      <TextField
        id={`ricezione-${pendiente.id}`}
        label={t(valor.sinFirma ? "ricezione.nameOptional" : "ricezione.name")}
        value={valor.nombre}
        maxLength={120}
        autoComplete="off"
        autoCapitalize="words"
        spellCheck={false}
        enterKeyHint="done"
        onChange={(e) => set({ nombre: e.target.value })}
        // La tecla "listo" del telefono cierra el teclado; no debe enviar el formulario.
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
      />

      <button type="button" onClick={() => set({ sinFirma: !valor.sinFirma, motivo: "" })} className="mt-2 py-1 text-[13px] font-semibold text-accent-400">
        {t(valor.sinFirma ? "ricezione.backToName" : "ricezione.noOne")}
      </button>
    </div>
  );
};
