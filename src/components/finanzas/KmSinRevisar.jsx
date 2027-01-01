import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listKmReclamosRequest } from "../../lib/kmReclamo.api";

const mesRoma = (valor) => new Date(valor).toLocaleDateString("en-CA", { timeZone: "Europe/Rome" }).slice(0, 7);

// Antes de cerrar el mes: km reclamados de ese mes que todavia no se revisaron (no estan sumados al pago).
export const KmSinRevisar = ({ month }) => {
  const [items, setItems] = useState([]);

  useEffect(() => {
    listKmReclamosRequest("PENDIENTES")
      .then(setItems)
      .catch(() => {});
  }, []);

  const delMes = items.filter((i) => mesRoma(i.fechaServicio) === month);
  if (delMes.length === 0) return null;
  const porAprobar = delMes.filter((i) => i.estado === "POR_APROBAR").length;
  const sinDeclarar = delMes.length - porAprobar;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-warning-500/40 bg-warning-500/10 px-4 py-3">
      <p className="text-[13px] text-ink-100">
        Km sin revisar de este mes: <b>{porAprobar}</b> por aprobar{sinDeclarar > 0 ? ` y ${sinDeclarar} sin declarar` : ""}. Todavía no están sumados al pago.
      </p>
      <Link to="/finanzas/km" className="text-[13px] font-semibold text-accent-400 hover:text-accent-300">
        Revisar
      </Link>
    </div>
  );
};
