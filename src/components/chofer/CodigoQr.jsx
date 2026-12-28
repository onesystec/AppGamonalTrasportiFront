import { useMemo } from "react";
import qrcode from "qrcode-generator";

// Siempre negro sobre blanco (tambien con la app en oscuro): es lo que mejor leen las camaras.
export const CodigoQr = ({ texto, label }) => {
  const { path, size } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(texto);
    qr.make();
    const total = qr.getModuleCount();
    let d = "";
    for (let y = 0; y < total; y += 1) {
      for (let x = 0; x < total; x += 1) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    }
    return { path: d, size: total };
  }, [texto]);

  return (
    <svg role="img" aria-label={label} viewBox={`-3 -3 ${size + 6} ${size + 6}`} className="mx-auto w-full max-w-[280px] rounded-2xl bg-white" shapeRendering="crispEdges">
      {/* El blanco va dentro del dibujo: una copia o captura del codigo tambien se puede leer. */}
      <rect x="-3" y="-3" width={size + 6} height={size + 6} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
};
