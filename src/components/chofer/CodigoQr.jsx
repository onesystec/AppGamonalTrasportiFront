import { useMemo } from "react";
import qrcode from "qrcode-generator";
import logo from "../../assets/logo.webp";

// Siempre oscuro sobre blanco (tambien con la app en oscuro): es lo que mejor leen las camaras. La correccion de errores va al maximo ("H")
// porque el logo tapa el centro.
const TINTA = "#0b1b3a";
const MARGEN = 2;
const OJO = 7;

// Las 3 esquinas que la camara usa para ubicar el codigo, redondeadas.
const Ojo = ({ x, y }) => (
  <>
    <rect x={x + 0.5} y={y + 0.5} width={OJO - 1} height={OJO - 1} rx="2" fill="none" stroke={TINTA} strokeWidth="1" />
    <rect x={x + 2} y={y + 2} width="3" height="3" rx="1" fill={TINTA} />
  </>
);

export const CodigoQr = ({ texto, label }) => {
  const { puntos, size, hueco } = useMemo(() => {
    const qr = qrcode(0, "H");
    qr.addData(texto);
    qr.make();
    const total = qr.getModuleCount();
    // Lado del hueco central (impar, para quedar centrado en la cuadricula).
    const lado = Math.floor(total * 0.36) | 1;
    const desde = (total - lado) / 2;
    const enOjo = (x, y) => (x < OJO && y < OJO) || (x >= total - OJO && y < OJO) || (x < OJO && y >= total - OJO);
    const enHueco = (x, y) => Math.hypot(x + 0.5 - total / 2, y + 0.5 - total / 2) < lado / 2;
    let d = "";
    for (let y = 0; y < total; y += 1) {
      for (let x = 0; x < total; x += 1) {
        if (qr.isDark(y, x) && !enOjo(x, y) && !enHueco(x, y)) d += `M${x} ${y + 0.5}a.5 .5 0 1 0 1 0a.5 .5 0 1 0 -1 0z`;
      }
    }
    return { puntos: d, size: total, hueco: { desde, lado } };
  }, [texto]);

  const centro = size / 2;
  const radio = hueco.lado / 2 - 0.5;

  return (
    <svg role="img" aria-label={label} viewBox={`${-MARGEN} ${-MARGEN} ${size + MARGEN * 2} ${size + MARGEN * 2}`} className="mx-auto block w-full max-w-[264px]">
      {/* El blanco va dentro del dibujo: una copia o captura del codigo tambien se puede leer. */}
      <rect x={-MARGEN} y={-MARGEN} width={size + MARGEN * 2} height={size + MARGEN * 2} fill="#fff" />
      <path d={puntos} fill={TINTA} />
      <Ojo x={0} y={0} />
      <Ojo x={size - OJO} y={0} />
      <Ojo x={0} y={size - OJO} />
      <clipPath id="qr-logo">
        <circle cx={centro} cy={centro} r={radio} />
      </clipPath>
      <image href={logo} x={centro - radio} y={centro - radio} width={radio * 2} height={radio * 2} clipPath="url(#qr-logo)" preserveAspectRatio="xMidYMid slice" />
      <circle cx={centro} cy={centro} r={radio} fill="none" stroke={TINTA} strokeOpacity="0.12" strokeWidth="0.25" />
    </svg>
  );
};
