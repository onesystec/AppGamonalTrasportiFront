import { useEffect, useRef, useState } from "react";
import { formularioInicial } from "../../pages/finanzas/gastos/formularioInicial";
import { VistaComprobante } from "../../pages/finanzas/gastos/VistaComprobante";
import { MAX_ARCHIVO_BYTES, estaBorrosa, leerArchivo, prepararArchivo, prepararLector } from "../../lib/lecturaFoto";
import { CameraPickButton } from "../ui/CameraPickButton";
import { FilePickButton } from "../ui/FilePickButton";
import { Spinner } from "../ui/Spinner";
import { CameraIcon, PaperclipIcon } from "../ui/icons";

const BOTON = "flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line/15 py-3 text-[14px] font-medium text-ink-100 hover:bg-line/10";

// Campo del comprobante en los formularios de la oficina: se toma la foto o se elige el archivo, se adjunta y se leen sus datos.
// `formulario` es el del chofer (formMancato, formCarburante, formOtro): dice que campos trae la lectura.
// onLeido({ archivo, valores, lecturaId }): valores es null si no se pudo leer nada.
export const LeerComprobante = ({ label, formulario, vehiculos = [], archivo, onLeido, onQuitar, error }) => {
  const [leyendo, setLeyendo] = useState(false);
  const [aviso, setAviso] = useState(null); // { texto, atencion }
  const [vista, setVista] = useState(null);
  // La lectura tarda: al terminar se usa la funcion de ese momento, y se descarta si ya se cerro el formulario.
  const alLeer = useRef(onLeido);
  const turno = useRef(0);
  useEffect(() => {
    alLeer.current = onLeido;
  });
  useEffect(() => {
    prepararLector().catch(() => {});
    return () => {
      turno.current += 1;
    };
  }, []);
  useEffect(() => () => vista && URL.revokeObjectURL(vista), [vista]);

  const elegir = async (e) => {
    const original = e.target.files?.[0];
    e.target.value = "";
    if (!original) return;
    if (original.size > MAX_ARCHIVO_BYTES) {
      setAviso({ texto: "El archivo pesa más de 15 MB.", atencion: true });
      return;
    }
    const mio = ++turno.current;
    setLeyendo(true);
    setAviso(null);
    let listo = null;
    try {
      listo = await prepararArchivo(original);
    } catch {
      setAviso({ texto: "No se pudo abrir el archivo. Prueba con un PDF o una imagen JPG o PNG.", atencion: true });
      setLeyendo(false);
      return;
    }
    let lectura = null;
    let borrosa = false;
    try {
      borrosa = listo.type !== "application/pdf" && (await estaBorrosa(listo));
      lectura = await leerArchivo(formulario.tipo, listo);
    } catch {
      // queda adjunto y se escribe a mano
    }
    if (mio !== turno.current) return;

    const leido = Object.values(lectura?.valores ?? {}).some(Boolean);
    const { form, dudosos } = formularioInicial({ filas: formulario.filas }, lectura, vehiculos, "");
    const porRevisar = formulario.filas
      .flat()
      .filter((c) => dudosos.has(c.id))
      .map((c) => c.label);
    setVista(URL.createObjectURL(listo));
    setLeyendo(false);
    setAviso(
      leido
        ? {
            texto: `${borrosa ? "La foto se ve borrosa. " : ""}Datos leídos: compáralos con el documento antes de guardar.${porRevisar.length ? ` Revisa: ${porRevisar.join(", ")}.` : ""}`,
            atencion: borrosa || porRevisar.length > 0,
          }
        : { texto: "No se pudieron leer los datos: escríbelos a mano.", atencion: true }
    );
    alLeer.current({ archivo: listo, valores: leido ? form : null, lecturaId: lectura?.lecturaId });
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line/15 p-4">
      <div>
        <p className="text-[14px] font-medium text-ink-50">{label}</p>
        <p className="text-[12px] text-ink-400">Los datos se leen solos. Imagen o PDF, hasta 15 MB.</p>
      </div>
      <div className="flex gap-2">
        <CameraPickButton onChange={elegir} onError={(texto) => setAviso({ texto, atencion: true })} disabled={leyendo} className={BOTON}>
          <CameraIcon className="h-4 w-4" />
          Tomar foto
        </CameraPickButton>
        <FilePickButton onChange={elegir} onError={(texto) => setAviso({ texto, atencion: true })} disabled={leyendo} className={BOTON}>
          <PaperclipIcon className="h-4 w-4" />
          Elegir archivo
        </FilePickButton>
      </div>
      {leyendo && (
        <div className="flex items-center gap-3 text-[13px] text-ink-300">
          <Spinner />
          Leyendo el documento… la primera vez tarda un poco más.
        </div>
      )}
      {!leyendo && archivo && vista && (
        <>
          <VistaComprobante foto={archivo} vista={vista} className="max-h-80 w-full bg-line/5" />
          <button
            type="button"
            onClick={() => {
              setAviso(null);
              setVista(null);
              onQuitar();
            }}
            className="self-end text-[12px] font-medium text-ink-300 hover:text-ink-50"
          >
            Quitar archivo
          </button>
        </>
      )}
      {!leyendo && aviso && <p className={`text-[13px] ${aviso.atencion ? "text-warning-500" : "text-success-500"}`}>{aviso.texto}</p>}
      {error && <p className="text-[12px] text-danger-500">{error}</p>}
    </div>
  );
};
