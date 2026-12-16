import { TextField } from "../ui/TextField";

export const MERCANCIA_VACIA = { mercePesoKg: "", merceDimensiones: "", merceBultos: "" };

export const MercanciaFields = ({ form, onChange, disabled }) => (
  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
    <TextField id="mercePesoKg" label="Mercancia: peso (kg)" inputMode="decimal" value={form.mercePesoKg} disabled={disabled} onChange={(e) => onChange("mercePesoKg", e.target.value)} />
    <TextField id="merceDimensiones" label="Dimensiones" value={form.merceDimensiones} disabled={disabled} onChange={(e) => onChange("merceDimensiones", e.target.value)} />
    <TextField id="merceBultos" label="Bultos" inputMode="numeric" value={form.merceBultos} disabled={disabled} onChange={(e) => onChange("merceBultos", e.target.value)} />
  </div>
);
