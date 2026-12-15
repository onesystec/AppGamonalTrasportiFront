// Telecamara de velocidad (autovelox) en estilo sobrio: caja metalica oscura de esquinas rectas sobre un poste, objetivo negro, panel del flash
// y una franja roja de aviso. Con `activa` hace destellos blanco frio en el mismo ciclo de 16 s que el flash de la tarjeta (ver .tele-* en index.css).
export const TelecamaraIcon = ({ activa = true, className = "h-[52px] w-[58px]" }) => (
  <svg viewBox="0 0 64 58" className={className} style={{ overflow: "visible" }} aria-hidden="true">
    <defs>
      <linearGradient id="tele-caja" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4a525e" />
        <stop offset="1" stopColor="#1e232b" />
      </linearGradient>
      <radialGradient id="tele-luz" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
        <stop offset="0.5" stopColor="#e2e8f0" stopOpacity="0.45" />
        <stop offset="1" stopColor="#e2e8f0" stopOpacity="0" />
      </radialGradient>
    </defs>

    {/* poste y soporte */}
    <rect x="30" y="36" width="4" height="22" fill="#4b5563" />
    <rect x="26" y="35" width="12" height="4" fill="#2f3640" />

    {/* caja con visera */}
    <path d="M2 9 L6 4 L58 4 L62 9 Z" fill="#2b313a" stroke="#11151a" strokeWidth="1" strokeLinejoin="round" />
    <rect x="4" y="9" width="56" height="27" rx="1.5" fill="url(#tele-caja)" stroke="#11151a" strokeWidth="1.2" />
    <rect x="4" y="32.5" width="56" height="3.5" fill="#b91c1c" opacity="0.9" />

    {/* objetivo */}
    <circle cx="21" cy="21.5" r="9.5" fill="#07090c" stroke="#7b8494" strokeWidth="1.4" />
    <circle cx="21" cy="21.5" r="6.3" fill="#0b1118" stroke="#2f3946" strokeWidth="1" />
    <circle cx="21" cy="21.5" r="2.4" fill="#18222f" />
    <path d="M15.8 18.6 A6.3 6.3 0 0 1 20 15.4" fill="none" stroke="#93a4b8" strokeWidth="1" strokeLinecap="round" opacity="0.45" />
    {activa && <circle cx="21" cy="21.5" r="9.5" fill="#ffffff" className="tele-destello" />}

    {/* panel del flash */}
    <rect x="36" y="13" width="20" height="16" rx="1" fill="#0d1117" stroke="#5b6573" strokeWidth="1" />
    <g fill="#cbd5e1" opacity="0.28">
      <rect x="38.5" y="15.5" width="4" height="11" />
      <rect x="44" y="15.5" width="4" height="11" />
      <rect x="49.5" y="15.5" width="4" height="11" />
    </g>
    {activa && <rect x="36" y="13" width="20" height="16" rx="1" fill="#ffffff" className="tele-destello" />}

    {/* led de estado */}
    <rect x="52.5" y="10.6" width="2.6" height="1.6" fill={activa ? "#ef4444" : "#7f1d1d"} className={activa ? "tele-led" : undefined} />

    {/* destello: halo frio + rayos finos */}
    {activa && (
      <g className="tele-destello">
        <circle cx="46" cy="21" r="30" fill="url(#tele-luz)" />
        <g stroke="#e2e8f0" strokeWidth="1.5" strokeLinecap="butt" opacity="0.9">
          <line x1="59" y1="21" x2="70" y2="21" />
          <line x1="58" y1="14" x2="67" y2="9" />
          <line x1="58" y1="28" x2="67" y2="33" />
          <line x1="46" y1="10" x2="46" y2="0" />
          <line x1="46" y1="32" x2="46" y2="41" />
        </g>
      </g>
    )}
  </svg>
);
