import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { CameraPickButton } from "../../components/ui/CameraPickButton";
import { FilePickButton } from "../../components/ui/FilePickButton";
import { SheetModal } from "../../components/ui/SheetModal";
import { Spinner } from "../../components/ui/Spinner";
import { CameraIcon, CheckCircleIcon, ChevronRightIcon, PaperclipIcon } from "../../components/ui/icons";
import { useDataRefresh } from "../../context/DataRefreshContext";
import { parseApiError } from "../../lib/api";
import { listCombustibleMetodosRequest } from "../../lib/combustible.api";
import { getContextoVehiculoRequest } from "../../lib/cronologiaVehicular.api";
import { confirmarLecturaRequest, estaBorrosa, leerComprobanteRequest, leerTexto, prepararFoto, prepararLector } from "../../lib/lecturaFoto";
import { listVehiclesRequest } from "../../lib/vehicles.api";
import { RevisionGasto } from "./gastos/RevisionGasto";
import { VistaComprobante } from "./gastos/VistaComprobante";
import { formCarburante } from "./gastos/formCarburante";
import { formMancato } from "./gastos/formMancato";
import { formOtro } from "./gastos/formOtro";
import { formularioInicial } from "./gastos/formularioInicial";

// El mismo limite que el servidor.
const MAX_ARCHIVO_BYTES = 15 * 1024 * 1024;
const esPdf = (file) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);

// El orden en que aparecen los tres botones.
const FORMULARIOS = Object.fromEntries([formMancato, formCarburante, formOtro].map((f) => [f.tipo, f]));

export const MisGastosInicio = () => {
  const { refresh: refrescarMancato } = useDataRefresh("mancato");
  const { refresh: refrescarCombustible } = useDataRefresh("combustible");
  const [vehiculos, setVehiculos] = useState([]);
  const [metodos, setMetodos] = useState([]);
  // { tipo, paso: "BORROSA" | "LEYENDO" | "REVISION" | "ENVIADO", foto, vista, deArchivo, lectura, inicial }. `foto` puede ser un PDF.
  const [actual, setActual] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  // Targa del vehiculo que el chofer confirmo al entrar (se pide una vez y se espera al armar el formulario).
  const targaActual = useRef(null);

  useEffect(() => {
    listVehiclesRequest().then(setVehiculos).catch(() => {});
    targaActual.current = getContextoVehiculoRequest().then((c) => c.suggested?.targa ?? "").catch(() => "");
    listCombustibleMetodosRequest().then(setMetodos).catch(() => {});
    prepararLector().catch(() => {});
  }, []);

  useEffect(() => () => actual?.vista && URL.revokeObjectURL(actual.vista), [actual?.vista]);

  const leer = async (tipo, foto, vista, deArchivo = false) => {
    setActual({ tipo, paso: "LEYENDO", foto, vista, deArchivo });
    let lectura = null;
    try {
      lectura = await leerComprobanteRequest(tipo, foto, esPdf(foto) ? "" : await leerTexto(foto));
    } catch {
      setError("No se pudo leer el comprobante. Escribe los datos a mano.");
    }
    const targa = await targaActual.current;
    // Si mientras tanto se cerro, no se vuelve a abrir.
    setActual((prev) =>
      prev?.foto === foto ? { ...prev, paso: "REVISION", lectura, inicial: formularioInicial(FORMULARIOS[tipo], lectura, vehiculos, targa) } : prev
    );
  };

  const alTomar = (tipo) => async (e) => {
    const original = e.target.files?.[0];
    e.target.value = "";
    if (!original) return;
    setError("");
    setFieldErrors({});
    try {
      const foto = await prepararFoto(original);
      const vista = URL.createObjectURL(foto);
      if (await estaBorrosa(foto)) setActual({ tipo, paso: "BORROSA", foto, vista });
      else await leer(tipo, foto, vista);
    } catch {
      setActual(null);
      setError("No se pudo abrir la foto. Vuelve a tomarla.");
    }
  };

  // Archivo o captura ya guardada en el telefono: no se le aplica el aviso de foto borrosa (no se puede repetir).
  const alElegir = (tipo) => async (e) => {
    const original = e.target.files?.[0];
    e.target.value = "";
    if (!original) return;
    setError("");
    setFieldErrors({});
    if (original.size > MAX_ARCHIVO_BYTES) {
      setActual(null);
      setError("El archivo pesa más de 15 MB.");
      return;
    }
    try {
      // Algunos telefonos entregan el PDF sin tipo y el servidor lo rechazaria.
      const foto = esPdf(original) ? new File([original], original.name, { type: "application/pdf" }) : await prepararFoto(original);
      await leer(tipo, foto, URL.createObjectURL(foto), true);
    } catch {
      setActual(null);
      setError("No se pudo abrir el archivo. Prueba con un PDF o una imagen JPG o PNG.");
    }
  };

  const confirmar = async (form) => {
    setEnviando(true);
    setError("");
    setFieldErrors({});
    try {
      await FORMULARIOS[actual.tipo].enviar(form, actual.foto);
      // Que falle el aprendizaje no debe hacer creer que no se envio.
      if (actual.lectura?.lecturaId) confirmarLecturaRequest(actual.lectura.lecturaId, form).catch(() => {});
      if (actual.tipo === "MANCATO") refrescarMancato();
      if (actual.tipo === "CARBURANTE") refrescarCombustible();
      setActual((prev) => ({ ...prev, paso: "ENVIADO" }));
    } catch (err) {
      const parsed = parseApiError(err);
      setError(parsed.message);
      setFieldErrors(parsed.fieldErrors || {});
    } finally {
      setEnviando(false);
    }
  };

  const cerrar = () => {
    setActual(null);
    setError("");
    setFieldErrors({});
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight text-ink-50">Mis gastos</h1>
        <p className="mt-1 text-[14px] text-ink-300">Fotografía el comprobante o sube el archivo.</p>
      </div>
      {!actual && <Alert>{error}</Alert>}

      {Object.values(FORMULARIOS).map(({ tipo, titulo, detalle, icono: Icono, color }) => (
        <div key={tipo} className="glass-surface flex items-stretch overflow-hidden rounded-3xl border">
          <CameraPickButton onChange={alTomar(tipo)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-3 py-4 text-left transition active:bg-line/10">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ backgroundColor: `hsl(${color} / 0.15)`, color: `hsl(${color})` }}>
              <Icono className="h-6 w-6" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[16px] font-semibold leading-snug text-ink-50">{titulo}</span>
              <span className="text-[13px] text-ink-300">{detalle}</span>
            </span>
            <CameraIcon className="h-5 w-5 shrink-0 text-ink-300" />
          </CameraPickButton>
          <FilePickButton
            onChange={alElegir(tipo)}
            className="flex w-16 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 border-l border-line/15 text-accent-400 transition active:bg-line/10"
          >
            <PaperclipIcon className="h-6 w-6" />
            <span className="text-[12px] font-medium">Archivo</span>
          </FilePickButton>
        </div>
      ))}

      <Link to="/finanzas/mis-envios" className="mt-1 flex items-center justify-center gap-1 py-2 text-[14px] font-medium text-accent-400">
        Ver mis envíos
        <ChevronRightIcon className="h-4 w-4" />
      </Link>

      <SheetModal open={Boolean(actual)} title={actual ? FORMULARIOS[actual.tipo].titulo : ""} onDismiss={cerrar}>
        {actual?.paso === "BORROSA" && (
          <div className="flex flex-col gap-4">
            <VistaComprobante foto={actual.foto} vista={actual.vista} className="max-h-96 w-full bg-line/5" />
            <p className="text-center text-[16px] font-semibold text-warning-500">La foto se ve borrosa. Vuelve a tomarla.</p>
            <CameraPickButton
              onChange={alTomar(actual.tipo)}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand py-3.5 text-[15px] font-semibold text-white"
              label="Repetir foto"
            />
            <button type="button" onClick={() => leer(actual.tipo, actual.foto, actual.vista)} className="py-2 text-[13px] text-ink-300 underline">
              Se lee bien, usar esta
            </button>
          </div>
        )}
        {actual?.paso === "LEYENDO" && (
          <div className="flex flex-col items-center gap-4 py-10 text-center">
            <VistaComprobante foto={actual.foto} vista={actual.vista} className="max-h-72" />
            <Spinner />
            <p className="text-[14px] text-ink-300">Leyendo el comprobante… la primera vez tarda un poco más.</p>
          </div>
        )}
        {actual?.paso === "REVISION" && (
          <RevisionGasto
            key={actual.vista}
            formulario={FORMULARIOS[actual.tipo]}
            inicial={actual.inicial}
            foto={actual.foto}
            vista={actual.vista}
            vehiculos={vehiculos}
            metodos={metodos}
            onEnviar={confirmar}
            onRepetir={alTomar(actual.tipo)}
            onElegirOtro={actual.deArchivo ? alElegir(actual.tipo) : null}
            enviando={enviando}
            error={error}
            fieldErrors={fieldErrors}
          />
        )}
        {actual?.paso === "ENVIADO" && (
          <div className="flex flex-col items-center gap-4 py-12 text-center">
            <CheckCircleIcon className="h-16 w-16 text-success-500" />
            <p className="text-[20px] font-semibold text-ink-50">Enviado</p>
            <p className="text-[14px] text-ink-300">Tu {FORMULARIOS[actual.tipo].titulo.toLowerCase()} ya está en el sistema.</p>
            <Button onClick={cerrar}>Subir otro</Button>
            <Link to={FORMULARIOS[actual.tipo].historial} className="text-[14px] font-medium text-accent-400">
              Ver mis envíos
            </Link>
          </div>
        )}
      </SheetModal>
    </div>
  );
};
