import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { EN_GMNL } from "../../lib/gmnl";
import { Spinner } from "../ui/Spinner";

export const ProtectedRoute = () => {
  const { isAuthenticated, initializing } = useAuth();

  if (initializing) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <Spinner className="h-6 w-6 border-line/20 border-t-line" />
      </div>
    );
  }

  // Dentro de GMNL no hay pantalla de entrada: si el pase no vale o caducó, se dice y basta.
  if (!isAuthenticated && EN_GMNL) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-6 text-center text-[14px] text-ink-300">
        El acceso desde GMNL caducó o no es válido. Recarga la página de One Driver Express en GMNL.
      </div>
    );
  }
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
};
