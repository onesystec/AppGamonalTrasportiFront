import { lazy, Suspense, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { PageLoader } from "../../components/ui/PageLoader";
import { useAuth } from "../../context/AuthContext";
import { useEsCelular } from "../../hooks/useEsCelular";

// Lazy: OwnerDashboardPage trae los graficos (recharts). Sin este split, cualquier
// chofer que abre el dashboard descargaria igual ese peso solo por compartir archivo
// con la vista de dueno, aunque nunca la use.
const ChoferDashboardPage = lazy(() =>
  import("./ChoferDashboardPage").then((m) => ({ default: m.ChoferDashboardPage })),
);
const OwnerDashboardPage = lazy(() =>
  import("./OwnerDashboardPage").then((m) => ({ default: m.OwnerDashboardPage })),
);

const IrARegistros = () => {
  const navigate = useNavigate();
  useEffect(() => {
    sessionStorage.setItem("oficina-inicio-visto", "1");
    navigate("/records", { replace: true });
  }, [navigate]);
  return <PageLoader />;
};

export const DashboardPage = ({ vista = "menu" }) => {
  const { user } = useAuth();
  const esCelular = useEsCelular();

  // Admin/supervisor en el celular: al abrir la app (primera vez de la sesion) van directo a Registros.
  // Despues, el boton Inicio los lleva al resumen con normalidad.
  if (esCelular && user && user.cargo !== "CHOFER" && user.cargo !== "CLIENTE" && vista === "menu" && !sessionStorage.getItem("oficina-inicio-visto")) {
    return <IrARegistros />;
  }

  return (
    <Suspense fallback={<PageLoader />}>
      {user?.cargo === "CHOFER" ? <ChoferDashboardPage vista={vista} /> : <OwnerDashboardPage />}
    </Suspense>
  );
};
