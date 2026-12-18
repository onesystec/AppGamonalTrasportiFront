import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from "../ui/icons";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DIAS = ["L", "M", "X", "J", "V", "S", "D"];
const clave = (y, m, d) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

// Boton con un calendario desplegable: un clic elige un dia, un segundo clic en el mismo mes elige hasta que dia (rango).
// value = { desde, hasta } en "AAAA-MM-DD" o null; onChange recibe el rango nuevo (o null al limpiar).
export const CalendarioRango = ({ value, onChange, mesInicial }) => {
  const [abierto, setAbierto] = useState(false);
  const [mes, setMes] = useState(mesInicial);
  const [primero, setPrimero] = useState(null); // primer clic a la espera del segundo
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const ref = useRef(null);
  const popRef = useRef(null);

  useEffect(() => {
    if (!abierto) return undefined;
    const cerrar = (e) => !ref.current?.contains(e.target) && !popRef.current?.contains(e.target) && setAbierto(false);
    document.addEventListener("mousedown", cerrar);
    return () => document.removeEventListener("mousedown", cerrar);
  }, [abierto]);

  const mover = (delta) => {
    const d = new Date(Date.UTC(mes.year, mes.month - 1 + delta, 1));
    setMes({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 });
  };

  const elegir = (k) => {
    const mismoMes = primero && primero.slice(0, 7) === k.slice(0, 7);
    if (primero && mismoMes) {
      onChange(k < primero ? { desde: k, hasta: primero } : { desde: primero, hasta: k });
      setPrimero(null);
      setAbierto(false);
    } else {
      setPrimero(k);
      onChange({ desde: k, hasta: k });
    }
  };

  const diasEnMes = new Date(Date.UTC(mes.year, mes.month, 0)).getUTCDate();
  const offset = (new Date(Date.UTC(mes.year, mes.month - 1, 1)).getUTCDay() + 6) % 7; // lunes primero
  const celdas = [...Array(offset).fill(null), ...Array.from({ length: diasEnMes }, (_, i) => i + 1)];
  const hoy = new Date();
  const hoyKey = clave(hoy.getUTCFullYear(), hoy.getUTCMonth() + 1, hoy.getUTCDate());
  const activo = Boolean(value);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Elegir fechas"
        title="Elegir fechas"
        aria-expanded={abierto}
        onClick={() => {
          const r = ref.current.getBoundingClientRect();
          setPos({ top: r.bottom + 8, left: Math.max(8, Math.min(r.left, window.innerWidth - 296)) });
          setAbierto((a) => !a);
          if (value) setMes({ year: Number(value.desde.slice(0, 4)), month: Number(value.desde.slice(5, 7)) });
        }}
        className={`inline-flex h-[38px] items-center justify-center gap-2 rounded-full border px-[10px] text-[13px] font-semibold text-ink-50 transition hover:bg-line/10 ${activo ? "border-accent-500/60 bg-accent-500/10" : "border-line/25"}`}
      >
        <CalendarIcon className="h-[18px] w-[18px]" />
        {activo && <span>{value.desde === value.hasta ? value.desde.slice(8) + "/" + value.desde.slice(5, 7) : `${value.desde.slice(8)}/${value.desde.slice(5, 7)} - ${value.hasta.slice(8)}/${value.hasta.slice(5, 7)}`}</span>}
      </button>
      {abierto && createPortal(
        <div ref={popRef} style={{ top: pos.top, left: pos.left }} className="glass-surface fixed z-[100] w-[288px] rounded-2xl border border-line/20 bg-slate-900 p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <button type="button" aria-label="Mes anterior" onClick={() => mover(-1)} className="rounded-lg p-1.5 text-ink-300 hover:bg-line/10 hover:text-ink-50">
              <ChevronLeftIcon className="h-4 w-4" />
            </button>
            <span className="text-[14px] font-semibold text-ink-50">{MESES[mes.month - 1]} {mes.year}</span>
            <button type="button" aria-label="Mes siguiente" onClick={() => mover(1)} className="rounded-lg p-1.5 text-ink-300 hover:bg-line/10 hover:text-ink-50">
              <ChevronRightIcon className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-y-1 text-center text-[12px]">
            {DIAS.map((d) => (
              <span key={d} className="py-1 font-medium text-ink-400">{d}</span>
            ))}
            {celdas.map((d, i) => {
              if (!d) return <span key={`v${i}`} />;
              const k = clave(mes.year, mes.month, d);
              const dentro = value && k >= value.desde && k <= value.hasta;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => elegir(k)}
                  className={`mx-auto h-8 w-8 rounded-full text-[13px] transition ${dentro ? "bg-accent-500 font-semibold text-slate-950" : "text-ink-100 hover:bg-line/15"} ${k === hoyKey && !dentro ? "ring-1 ring-accent-500/60" : ""}`}
                >
                  {d}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[12px] text-ink-400">{primero ? "Elige el ultimo dia (o el mismo para uno solo)." : "Elige un dia; un segundo clic en el mismo mes elige varios."}</p>
          {value && (
            <button
              type="button"
              onClick={() => {
                setPrimero(null);
                onChange(null);
                setAbierto(false);
              }}
              className="mt-1 text-[13px] font-semibold text-accent-400 hover:text-accent-300"
            >
              Quitar fechas
            </button>
          )}
        </div>,
        document.body
      )}
    </div>
  );
};
