import { NavLink, Outlet, useLocation } from "react-router-dom";
import { NotificationsProvider } from "../../context/NotificationsContext";

// Vista dentro de GMNL (solo lectura): sin el menu lateral ni las barras de la app. Los modulos van arriba, compactos, y el
// submenu del modulo activo sale pegado debajo en su mismo color (mismo diseño que Gamonal Finanzas y One Driver Salute en GMNL).
// Recursos Humanos no aparece: no se ve desde GMNL (el servidor tambien lo bloquea).
const MODULOS = [
  { to: "/", label: "Inicio", end: true },
  { to: "/resumen", label: "Resumen" },
  { to: "/records", label: "Registros" },
  {
    to: "/finanzas",
    label: "Finanzas",
    subs: [
      { to: "/finanzas", label: "Resumen", end: true },
      { to: "/finanzas/horas", label: "Horas" },
      { to: "/finanzas/pagos", label: "Pago a choferes" },
      { to: "/finanzas/resumen-choferes", label: "Resumen choferes" },
      { to: "/finanzas/paradas", label: "Paradas" },
      { to: "/finanzas/gastos", label: "Gastos de servicios" },
      { to: "/finanzas/combustible", label: "Combustible" },
      { to: "/finanzas/mancato", label: "Mancato Pagamento" },
      { to: "/finanzas/otros-gastos", label: "Otros gastos" },
      { to: "/finanzas/sollecitos", label: "Sollecitos" },
      { to: "/finanzas/multas", label: "Multas" },
      { to: "/finanzas/area-c", label: "Área C" },
    ],
  },
  { to: "/choferes", label: "Choferes" },
  { to: "/trabajos-adicionales", label: "Trabajos adicionales" },
  { to: "/permisos", label: "Permisos" },
  { to: "/disponibilidad", label: "Disponibilitá" },
  { to: "/cronologia-vehicular", label: "Cronología vehicular" },
  { to: "/vehiculos", label: "Vehículos" },
  { to: "/vencimientos", label: "Vencimientos" },
  {
    to: "/mapa",
    label: "Mapa",
    subs: [
      { to: "/mapa", label: "Mapa", end: true },
      { to: "/mapa/seguimiento", label: "Seguimiento" },
      { to: "/mapa/encuentro", label: "Encuentro" },
    ],
  },
  { to: "/mecanica", label: "Mecánica" },
  { to: "/acceso-clientes", label: "Acceso clientes" },
  { to: "/app-collegate", label: "App collegate" },
];

const esDe = (pathname, m) => (m.end ? pathname === m.to : pathname === m.to || pathname.startsWith(`${m.to}/`));

export const GmnlShell = () => {
  const { pathname } = useLocation();
  const activo = MODULOS.find((m) => esDe(pathname, m)) ?? null;
  const subs = activo?.subs;
  const subActivo = subs?.find((s) => esDe(pathname, s))?.to;

  return (
    <NotificationsProvider>
      <div className="gmnl-shell min-h-dvh bg-background">
        <div className="gmnl-cab">
          <nav className="gmnl-mods" aria-label="Módulos de One Driver Express">
            {MODULOS.map((m) => (
              <NavLink key={m.to} to={m.to} end={m.end} className={m === activo ? "gmnl-mod on" : "gmnl-mod"} aria-current={m === activo ? "page" : undefined}>
                {m.label}
              </NavLink>
            ))}
            <span className="gmnl-lectura">Solo lectura</span>
          </nav>
          {subs && (
            <nav className="gmnl-subs" aria-label={activo.label}>
              {subs.map((s) => (
                <NavLink key={s.to} to={s.to} end={s.end} className={s.to === subActivo ? "gmnl-sub on" : "gmnl-sub"} aria-current={s.to === subActivo ? "page" : undefined}>
                  {s.label}
                </NavLink>
              ))}
            </nav>
          )}
        </div>
        <main className="px-4 pb-10 pt-2 sm:px-5">
          <Outlet />
        </main>
      </div>
    </NotificationsProvider>
  );
};
