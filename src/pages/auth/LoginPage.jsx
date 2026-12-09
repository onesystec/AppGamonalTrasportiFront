import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { PasswordField } from "../../components/ui/PasswordField";
import { TextField } from "../../components/ui/TextField";
import { AuthLayout } from "../../components/layout/AuthLayout";
import { ArrowRightIcon, FingerprintIcon, LockIcon, MailIcon } from "../../components/ui/icons";
import { useAuth } from "../../context/AuthContext";
import { parseApiError } from "../../lib/api";
import { activarDispositivoRequest } from "../../lib/auth.api";
import {
  confirmarIdentidad,
  esCancelacion,
  estadoHuella,
  guardarHuella,
  huellaGuardadaPara,
  noOfrecerHuella,
  nombreDispositivo,
  ofrecerHuellaA,
} from "../../lib/dispositivo";

// Despues de entrar con la contrasena: ofrece activar la huella / Face ID / PIN en este movil (la contrasena sigue en memoria
// solo para esta activacion; no se guarda en ningun lado).
const OfertaHuella = ({ metodo, password, user, onFin }) => {
  const [activando, setActivando] = useState(false);
  const [error, setError] = useState("");

  const activar = async () => {
    setError("");
    setActivando(true);
    try {
      await confirmarIdentidad();
      const { dispositivo, token } = await activarDispositivoRequest({ password, nombre: nombreDispositivo() });
      await guardarHuella({ id: dispositivo.id, token }, user.nombre);
      onFin();
    } catch (err) {
      setActivando(false);
      if (!esCancelacion(err)) setError(err?.response ? parseApiError(err).message : "No se pudo activar en este dispositivo.");
    }
  };

  const ahoraNo = () => {
    noOfrecerHuella(user.id);
    onFin();
  };

  return (
    <AuthLayout title="Entra más rápido" subtitle={`¿Quieres usar ${metodo} la próxima vez?`}>
      <div className="space-y-5">
        <Alert>{error}</Alert>
        <div className="flex items-start gap-3 rounded-2xl glass-surface-sm p-4 text-[13px] text-ink-300">
          <FingerprintIcon className="h-6 w-6 shrink-0 text-brand" />
          <p>
            Cuando se cierre tu sesión podrás volver a entrar con {metodo} o el PIN de este dispositivo. Tu contraseña no se guarda en el
            móvil. Puedes quitarlo cuando quieras desde tu perfil.
          </p>
        </div>
        <Button loading={activando} onClick={activar}>
          <FingerprintIcon />
          Activar
        </Button>
        <Button variant="ghost" disabled={activando} onClick={ahoraNo}>
          Ahora no
        </Button>
      </div>
    </AuthLayout>
  );
};

export const LoginPage = () => {
  const { login, loginConHuella } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ correoElectronico: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [huella, setHuella] = useState({ disponible: false, metodo: null });
  const [huellaDe, setHuellaDe] = useState(huellaGuardadaPara);
  const [entrandoConHuella, setEntrandoConHuella] = useState(false);
  const [oferta, setOferta] = useState(null);
  const autoPedida = useRef(false);

  const entrar = useCallback(() => navigate("/", { replace: true }), [navigate]);

  const handleHuella = useCallback(async () => {
    setFormError("");
    setEntrandoConHuella(true);
    const result = await loginConHuella();
    setEntrandoConHuella(false);
    if (result.ok) {
      entrar();
      return;
    }
    setHuellaDe(huellaGuardadaPara());
    if (!result.cancelado) setFormError(result.error.message);
  }, [loginConHuella, entrar]);

  // Si este movil tiene la huella activada, se pide sola al abrir el login (una vez); si se cancela queda el boton.
  useEffect(() => {
    let vivo = true;
    estadoHuella().then((estado) => {
      if (!vivo) return;
      setHuella(estado);
      if (estado.disponible && huellaGuardadaPara() && !autoPedida.current) {
        autoPedida.current = true;
        handleHuella();
      }
    });
    return () => {
      vivo = false;
    };
  }, [handleHuella]);

  const handleChange = (field) => (e) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});
    setLoading(true);

    const puedeOfrecer = huella.disponible && !huellaGuardadaPara();
    const result = await login(form, { diferir: puedeOfrecer });

    setLoading(false);

    if (!result.ok) {
      setFormError(result.error.message);
      setFieldErrors(result.error.fieldErrors || {});
      return;
    }

    if (puedeOfrecer && ofrecerHuellaA(result.user.id)) {
      setOferta({ password: form.password, user: result.user, completar: result.completar });
      return;
    }
    result.completar();
    entrar();
  };

  if (oferta) {
    const fin = () => {
      oferta.completar();
      entrar();
    };
    return <OfertaHuella metodo={huella.metodo} password={oferta.password} user={oferta.user} onFin={fin} />;
  }

  return (
    <AuthLayout
      title="Bienvenido"
      subtitle="Inicia sesión en ONE DRIVER Express"
      footer="¿Sin cuenta? Pídesela a la oficina."
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        {location.state?.resetSuccess && (
          <Alert variant="success">
            Tu contraseña se actualizó correctamente. Inicia sesión con tus nuevos datos.
          </Alert>
        )}
        <Alert>{formError}</Alert>

        {huella.disponible && huellaDe && (
          <>
            <Button onClick={handleHuella} loading={entrandoConHuella} disabled={loading}>
              <FingerprintIcon />
              Entrar como {huellaDe} con {huella.metodo}
            </Button>
            <div className="flex items-center gap-3 text-[12px] text-ink-400">
              <span className="h-px flex-1 bg-line/15" />o con tu contraseña
              <span className="h-px flex-1 bg-line/15" />
            </div>
          </>
        )}

        <TextField
          id="correoElectronico"
          label="Correo electrónico"
          icon={MailIcon}
          type="email"
          autoComplete="email"
          placeholder="tucorreo@ejemplo.com"
          value={form.correoElectronico}
          onChange={handleChange("correoElectronico")}
          error={fieldErrors.correoElectronico?.[0]}
          required
        />

        <div>
          <PasswordField
            id="password"
            label="Contraseña"
            icon={LockIcon}
            autoComplete="current-password"
            placeholder="••••••••"
            value={form.password}
            onChange={handleChange("password")}
            error={fieldErrors.password?.[0]}
            required
          />
          <div className="mt-2 text-right">
            <Link
              to="/forgot-password"
              className="text-[13px] font-medium text-brand hover:text-brand-light"
            >
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
        </div>

        <Button type="submit" loading={loading} disabled={entrandoConHuella} variant={huella.disponible && huellaDe ? "ghost" : "primary"}>
          Iniciar sesión
          <ArrowRightIcon />
        </Button>
      </form>
    </AuthLayout>
  );
};
