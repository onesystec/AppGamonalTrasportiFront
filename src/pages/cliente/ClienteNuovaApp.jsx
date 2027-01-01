import { useEffect, useLayoutEffect, useState } from "react";
import logo from "../../assets/logo.webp";
import { OneSystecMark } from "../../components/ui/OneSystecMark";
import { ArrowRightIcon } from "../../components/ui/icons";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { translate } from "../../i18n/index.jsx";
import { isEmbedded } from "../../lib/embedded";

// Siempre en italiano, sea cual sea el idioma de la sesion.
const t = (key) => translate("it", key);

const trazo = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };

const EnlaceExternoIcon = (props) => (
  <svg {...trazo} {...props}>
    <path d="M11 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5" />
    <path d="M14 4h6v6M20 4l-9 9" />
  </svg>
);

const CorazonIcon = (props) => (
  <svg {...trazo} {...props}>
    <path d="M12 20s-8-4.6-8-10.4A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.6C20 15.4 12 20 12 20z" />
  </svg>
);

const Linea = ({ className }) => <span className={`h-px bg-[#cbd6e6] ${className}`} />;

// Cuanto se agranda (o achica) el contenido segun la pantalla. En el celular se queda a su tamano normal.
const calcularEscala = () => Math.max(0.85, Math.min(1.7, window.innerHeight / 800, Math.max(1, window.innerWidth / 560)));

const useEscala = () => {
  const [escala, setEscala] = useState(calcularEscala);
  useEffect(() => {
    const ajustar = () => setEscala(calcularEscala());
    window.addEventListener("resize", ajustar);
    return () => window.removeEventListener("resize", ajustar);
  }, []);
  return escala;
};

// Ondas decorativas de las esquinas.
const Ondas = () => (
  <>
    <svg viewBox="0 0 180 130" aria-hidden="true" className="pointer-events-none absolute right-0 top-0 w-[45vmin]">
      <path d="M0 0H180V128C158 98 128 84 92 72 50 58 18 36 0 0Z" fill="#a9ccf4" fillOpacity="0.75" />
      <path d="M48 0H180V96C162 70 138 60 112 49 84 37 62 22 48 0Z" fill="#3d80d6" fillOpacity="0.8" />
    </svg>
    <svg viewBox="0 0 210 110" aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 w-[52vmin]">
      <path d="M0 0C50 10 82 34 116 62 146 86 176 102 210 110H0Z" fill="#a9ccf4" fillOpacity="0.75" />
      <path d="M0 30C44 38 74 58 104 80 130 98 154 107 186 110H0Z" fill="#2a6cc4" />
      <path d="M0 52C34 58 58 72 84 90 104 102 122 108 146 110H0Z" fill="#04306e" />
    </svg>
  </>
);

// Unica pantalla de un cliente que ya tiene su propia app (ver lib/portaleCliente.js).
export const ClienteNuovaApp = ({ portale: { nombre, logo: logoPortale, url } }) => {
  const { logout } = useAuth();
  const { theme } = useTheme();
  const escala = useEscala();

  // Esta pantalla va siempre en claro, sin cambiar el tema guardado.
  useLayoutEffect(() => {
    const { classList } = document.documentElement;
    const eraOscuro = classList.contains("dark");
    classList.remove("dark");
    classList.add("light");
    return () => {
      if (!eraOscuro) return;
      classList.remove("light");
      classList.add("dark");
    };
  }, [theme]);

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-white">
      <Ondas />
      <div style={{ zoom: escala }} className="relative flex w-full max-w-[476px] flex-col items-center px-5 py-14 text-center sm:px-10">
        <div className="flex items-center justify-center gap-5">
          <img src={logo} alt="ONE DRIVER Express" className="h-[88px] w-[88px] rounded-[22px] border border-[#dbe3ef] bg-white object-contain p-2 shadow-sm" />
          <ArrowRightIcon className="h-7 w-7 shrink-0 text-[#7b8fae]" aria-hidden="true" />
          <img src={logoPortale} alt={nombre} className="h-[86px] w-[86px] rounded-[20px] object-cover" />
        </div>
        <h1 className="mt-9 text-[clamp(23px,6.6vw,31px)] font-bold leading-[1.3] text-[#06205c] sm:whitespace-pre-line">{t("portal.title")}</h1>
        <p className="mt-5 text-[16px] leading-[1.65] text-[#3c4f6e] sm:whitespace-pre-line">{t("portal.body")}</p>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="mt-6 flex min-h-[64px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#0563c1] to-[#04408f] px-3 py-3 text-[15px] sm:gap-3 sm:px-5 sm:text-[17px] font-semibold text-white shadow-[0_8px_18px_rgba(4,64,143,0.28)] transition-all hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#0563c1]/35 active:scale-[0.98]"
        >
          <EnlaceExternoIcon className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" />
          {t("portal.button")}
        </a>
        <div className="mt-5 flex w-full items-center gap-3">
          <Linea className="min-w-0 flex-1" />
          <span className="break-all text-[15px] text-[#3c4f6e]">{url.replace(/^https:\/\/|\/$/g, "")}</span>
          <Linea className="min-w-0 flex-1" />
        </div>
        <p className="mt-7 flex items-center gap-2 text-[17px] text-[#06205c]">
          {t("portal.thanks")}
          <CorazonIcon className="h-[22px] w-[22px] text-[#0563c1]" />
        </p>
        {!isEmbedded && (
          <div className="mt-8 flex items-center gap-3">
            <Linea className="w-8" />
            <button type="button" onClick={logout} className="rounded-full px-2 py-1 text-[14px] text-[#3c4f6e] hover:bg-[#eef3fa]">
              {t("nav.signOut")}
            </button>
            <Linea className="w-8" />
          </div>
        )}
        <OneSystecMark variant="madeBy" className="mt-4 flex" />
      </div>
    </main>
  );
};
