// Telecamara de velocidad (autovelox) dibujada: caja gris sobre un poste, objetivo grande, ventana del flash y un led rojo.
// Con `activa` hace destellos en el mismo ciclo de 16 s que el flash de la tarjeta (ver .tele-* en index.css).
export const TelecamaraIcon = ({ activa = true, className = "h-[52px] w-[58px]" }) => (
  <svg viewBox="0 0 64 58" className={className} style={{ overflow: "visible" }} aria-hidden="true">
    <defs>
      <linearGradient id="tele-caja" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#e5e7eb" />
        <stop offset="1" stopColor="#7b8493" />
      </linearGradient>
      <radialGradient id="tele-lente" cx="0.38" cy="0.35" r="0.8">
        <stop offset="0" stopColor="#60a5fa" />
        <stop offset="0.55" stopColor="#1e3a8a" />
        <stop offset="1" stopColor="#0b1220" />
      </radialGradient>
      <radialGradient id="tele-luz" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#ffffff" stopOpacity="1" />
        <stop offset="0.45" stopColor="#fef08a" stopOpacity="0.75" />
        <stop offset="1" stopColor="#fef08a" stopOpacity="0" />
      </radialGradient>
    </defs>

    {/* poste y brazo */}
    <rect x="29" y="36" width="6" height="22" rx="1.5" fill="#6b7280" />
    <rect x="26" y="34" width="12" height="5" rx="1.5" fill="#4b5563" />

    {/* caja */}
    <rect x="3" y="7" width="58" height="30" rx="6" fill="url(#tele-caja)" stroke="#374151" strokeWidth="1.6" />
    <rect x="1" y="4" width="62" height="6" rx="3" fill="#4b5563" />
    <rect x="9" y="12" width="46" height="1.4" rx="0.7" fill="#ffffff" opacity="0.35" />

    {/* objetivo */}
    <circle cx="21" cy="24" r="10.5" fill="#111827" stroke="#9ca3af" strokeWidth="2" />
    <circle cx="21" cy="24" r="7" fill="url(#tele-lente)" />
    <circle cx="18" cy="20.8" r="2" fill="#ffffff" opacity="0.85" />
    {activa && <circle cx="21" cy="24" r="10.5" fill="#ffffff" className="tele-destello" />}

    {/* ventana del flash */}
    <rect x="37" y="15" width="17" height="18" rx="3" fill="#fde68a" stroke="#92400e" strokeWidth="1" opacity="0.95" />
    <rect x="39.5" y="17.5" width="12" height="13" rx="1.5" fill="#fffbeb" opacity="0.7" />

    {/* led */}
    <circle cx="55.5" cy="12" r="1.8" fill={activa ? "#ef4444" : "#7f1d1d"} className={activa ? "tele-led" : undefined} />

    {/* destello: halo + rayos saliendo de la ventana */}
    {activa && (
      <g className="tele-destello">
        <circle cx="45.5" cy="24" r="30" fill="url(#tele-luz)" />
        <g stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round">
          <line x1="58" y1="24" x2="70" y2="24" />
          <line x1="56" y1="14" x2="66" y2="7" />
          <line x1="56" y1="34" x2="66" y2="41" />
          <line x1="45" y1="9" x2="45" y2="-2" />
          <line x1="45" y1="39" x2="45" y2="50" />
        </g>
      </g>
    )}
  </svg>
);
