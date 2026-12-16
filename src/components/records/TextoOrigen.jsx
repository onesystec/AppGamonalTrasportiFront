import { GlassCard } from "../ui/GlassCard";

// El texto tal como llego (queda guardado como descripcion del servicio).
export const TextoOrigen = ({ texto }) => (
  <GlassCard className="!p-4">
    <h2 className="text-[15px] font-semibold text-ink-50">Texto de origen</h2>
    <p className="mt-2 max-h-64 overflow-y-auto whitespace-pre-line rounded-xl bg-line/[0.06] px-3 py-2.5 text-[13px] text-ink-200">{texto || "Sin texto."}</p>
  </GlassCard>
);
