import { useEffect, useMemo, useRef, useState } from "react";
import { useT } from "../../i18n/index.jsx";
import { fotoRecuperada, olvidarRecuperada } from "../../lib/fotoRecuperada";
import { OverlayAbiertoContext } from "../../context/OverlayContext";
import { RetiroModal } from "../chofer/RetiroModal";
import { Link } from "react-router-dom";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { CameraPickButton } from "../ui/CameraPickButton";
import { CheckCircleIcon, CloseIcon, FileTextIcon, PaperclipIcon } from "../ui/icons";
import { Spinner } from "../ui/Spinner";
import { TextField } from "../ui/TextField";
import { Textarea } from "../ui/Textarea";
import { parseApiError } from "../../lib/api";
import { cierreServicioRequest } from "../../lib/horas.api";
import { getPruebasPendientesRequest, getRecordRequest, guardarPruebaRequest, listRecordFilesRequest, updateDeclaracionesRequest, uploadRecordFileRequest } from "../../lib/records.api";
import { ViajeStops } from "../chofer/ViajeStops";
import { FaltantesSwitches } from "../records/FaltantesPanel";
import { datosRicezione, RicezioneCampos, ricezioneLista } from "./RicezioneCampos";

const MIN_CHIPS = [0, 15, 30, 45, 60];

const unirArchivos = (actuales, nuevos) => [...(actuales ?? []), ...nuevos.filter((n) => !(actuales ?? []).some((a) => a.id === n.id))];

const MinutesField = ({ id, label, hint, value, onChange }) => (
  <div>
    <TextField
      id={id}
      label={label}
      type="number"
      inputMode="numeric"
      min="0"
      step="5"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
    <div className="mt-2 flex flex-wrap gap-1.5">
      {MIN_CHIPS.map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => onChange(String(m))}
          className={
            Number(value) === m
              ? "rounded-full bg-accent-500/20 px-2.5 py-1 text-[12px] font-medium text-accent-400"
              : "rounded-full glass-surface-sm px-2.5 py-1 text-[12px] text-ink-300 hover:bg-line/10"
          }
        >
          {m === 0 ? "Ninguna" : `${m} min`}
        </button>
      ))}
    </div>
    {hint && <p className="mt-1.5 text-[12px] text-ink-400">{hint}</p>}
  </div>
);

// Cierre de un servicio por el chofer. Ya no declara horas: las horas de manejo salen de los km del sistema (km / 85). Solo:
// la espera del servicio, la foto de la bolla de entrega (obligatoria; puede ser mas de una) y las declaraciones de
// peajes y carburante (con sus fotos de mancato pagamento y de carburante). Al enviar, el servicio queda entregado.
const FormularioCierre = ({ record: recordProp, onClose, onDone }) => {
  // El servicio se vuelve a pedir cada vez que se sube un peaje o un comprobante, para que su aviso pase a "subido".
  const [record, setRecord] = useState(recordProp);
  // Formularios de peaje / carburante abiertos: "Terminar servicio" guarda primero los que hayan quedado a medias.
  const submitsRef = useRef(new Map());
  const [esperaMin, setEsperaMin] = useState(String(record.jornada?.esperaMin ?? 0));
  const [comentarios, setComentarios] = useState(record.comentarios ?? "");
  const t = useT();
  // Cada foto se sube en cuanto se toma: si el telefono cierra la app, ya esta guardada. En `bollas` quedan solo las que
  // todavia no subieron (se reintentan al terminar).
  const [bollas, setBollas] = useState(() => [fotoRecuperada(recordProp.id, "FOTO_ENTREGA")].filter(Boolean));
  const [bollasGuardadas, setBollasGuardadas] = useState(null);
  const subidasRef = useRef(new Map());
  const [, setSubidas] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [esperaEstado, setEsperaEstado] = useState(null); // PENDIENTE = la espera espera la aprobacion de un responsable
  // Lo que el chofer declara sobre peajes y carburante de este servicio.
  const [declared, setDeclared] = useState(() => ({
    sinPeajeIda: Boolean(record.faltantes?.declarado?.sinPeajeIda),
    sinPeajeVuelta: Boolean(record.faltantes?.declarado?.sinPeajeVuelta),
    sinCombustible: Boolean(record.faltantes?.declarado?.sinCombustible),
  }));
  const viaje = record.compactado?.principal ? record.compactado : null;
  // Quien firmo la bolla (servicios DHL): se confirma al terminar. null = todavia se esta preguntando que falta.
  const [porConfirmar, setPorConfirmar] = useState(null);
  const [recibidos, setRecibidos] = useState({});
  const faltaNombre = Boolean(porConfirmar?.some((p) => !ricezioneLista(recibidos[p.id])));

  useEffect(() => {
    let cancelled = false;
    const pedir = () => getPruebasPendientesRequest(record.id);
    pedir()
      .catch(pedir)
      // Si no se puede saber, no se le impide al chofer terminar.
      .catch(() => [])
      .then((lista) => !cancelled && setPorConfirmar(lista));
    return () => {
      cancelled = true;
    };
  }, [record.id]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [saving, onClose]);

  // Bollas que ya se subieron antes (por ejemplo desde otra sesion).
  useEffect(() => {
    let cancelled = false;
    listRecordFilesRequest(record.id)
      .then((files) => {
        if (!cancelled) setBollasGuardadas((prev) => unirArchivos(files.filter((f) => f.tipoArchivo === "FOTO_ENTREGA"), prev ?? []));
      })
      .catch(() => {
        if (!cancelled) setBollasGuardadas((prev) => prev ?? []);
      });
    return () => {
      cancelled = true;
    };
  }, [record.id]);

  const totalBollas = (bollasGuardadas?.length ?? 0) + bollas.length;
  // Vista en miniatura de las fotos que se van a subir.
  const miniaturas = useMemo(() => bollas.map((file) => (file.type.startsWith("image/") ? URL.createObjectURL(file) : null)), [bollas]);
  useEffect(() => () => miniaturas.forEach((url) => url && URL.revokeObjectURL(url)), [miniaturas]);

  const faltaFoto = Boolean(record.bollaEntregaObligatoria) && totalBollas === 0;

  // Devuelve la subida en curso si la foto ya se esta mandando, para no subirla dos veces.
  const subirBolla = (file) => {
    let subida = subidasRef.current.get(file);
    if (!subida) {
      subida = uploadRecordFileRequest(record.id, file, "FOTO_ENTREGA")
        .then((guardada) => {
          olvidarRecuperada(record.id, "FOTO_ENTREGA");
          setBollas((prev) => prev.filter((f) => f !== file));
          setBollasGuardadas((prev) => unirArchivos(prev, [guardada]));
        })
        .catch((err) => {
          subidasRef.current.delete(file);
          throw err;
        })
        .finally(() => setSubidas((n) => n + 1));
      subidasRef.current.set(file, subida);
    }
    return subida;
  };

  const addBollas = (e) => {
    const picked = [...(e.target.files ?? [])];
    e.target.value = "";
    if (!picked.length) return;
    setError("");
    setBollas((prev) => [...prev, ...picked]);
    picked.forEach((file) => subirBolla(file).catch((err) => setError(parseApiError(err).message)));
  };

  const recargarServicio = () =>
    getRecordRequest(record.id)
      .then(setRecord)
      .catch(() => {});

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      for (const submit of submitsRef.current.values()) {
        if (!(await submit())) {
          setError("Hay un formulario de peaje o carburante abierto con datos sin guardar: guardalo o cancelalo para terminar.");
          setSaving(false);
          return;
        }
      }
      // La foto va antes de terminar: sin ella el servidor no deja entregar.
      await Promise.all(bollas.map(subirBolla));
      // El nombre va antes de terminar: el aviso de entrega a la otra app ya lo lleva.
      for (const p of porConfirmar) {
        await guardarPruebaRequest(p.id, datosRicezione(recibidos[p.id]));
        setPorConfirmar((lista) => lista.filter((x) => x.id !== p.id));
      }
      const cierre = await cierreServicioRequest(record.id, {
        esperaMin: Number(esperaMin) || 0,
        ...(comentarios.trim() ? { comentarios: comentarios.trim() } : {}),
      });
      setEsperaEstado(cierre?.esperaEstado ?? null);
      // Declaraciones de peajes y carburante, si el chofer las cambio.
      const changed = Object.fromEntries(
        Object.entries(declared).filter(([field, value]) => value !== Boolean(record.faltantes?.declarado?.[field]))
      );
      if (Object.keys(changed).length > 0) await updateDeclaracionesRequest(record.id, changed).catch(() => {});
      setSent(true);
      onDone?.();
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Cerrar"
        onClick={() => !saving && onClose()}
        className="absolute inset-0 bg-backdrop backdrop-blur-sm"
      />

      <div className="glass-surface relative z-10 max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-background p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:rounded-3xl sm:p-6">
        {sent ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <CheckCircleIcon className="h-12 w-12 text-success-500" />
            <h2 className="text-[19px] font-semibold text-ink-50">Servicio terminado</h2>
            <p className="text-[14px] text-ink-300">
              {esperaEstado === "PENDIENTE"
                ? "Tu espera quedó registrada: un responsable la revisa y, cuando la apruebe, se suma a tu pago."
                : "Tu espera quedó registrada."}
            </p>
            <div className="mt-2 w-full rounded-2xl bg-warning-500/10 px-4 py-3 text-left">
              <p className="text-[14px] font-medium text-ink-50">¿Pasaste por algun peaje sin pagar?</p>
              <p className="mt-0.5 text-[13px] text-ink-300">Sube el aviso de mancato pagamento ahora para no olvidarte.</p>
              <Link
                to="/finanzas/mancato/new"
                className="mt-2 inline-block text-[13px] font-semibold text-accent-400 hover:text-accent-300"
              >
                Subir mancato pagamento &rarr;
              </Link>
            </div>
            <Button className="mt-2" onClick={onClose}>
              Listo
            </Button>
          </div>
        ) : porConfirmar === null ? (
          <div className="flex justify-center py-10">
            <Spinner className="h-7 w-7" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div>
              <h2 className="text-[19px] font-semibold text-ink-50">{viaje ? "Terminar viaje" : "Terminar servicio"}</h2>
              <p className="mt-0.5 text-[13px] text-ink-300">
                {record.codigo} &middot; {record.destinazione}
              </p>
            </div>

            {viaje && (
              <div className="rounded-xl bg-accent-500/10 px-4 py-3">
                <p className="mb-2 text-[13px] text-ink-200">
                  <b className="text-accent-300">Viaje compacto de {viaje.total} servicios.</b> Al enviar, todos los
                  servicios del viaje quedan entregados. La espera y la bolla son las de todo el viaje.
                </p>
                <ViajeStops compactado={viaje} />
              </div>
            )}

            <Alert>{error}</Alert>

            {porConfirmar.map((p) => (
              <RicezioneCampos key={p.id} pendiente={p} conCodigo={porConfirmar.length > 1 || p.id !== record.id} valor={recibidos[p.id]} onChange={(valor) => setRecibidos((prev) => ({ ...prev, [p.id]: valor }))} />
            ))}

            <MinutesField
              id="cierre-espera"
              label="Espera (minutos)"
              value={esperaMin}
              onChange={setEsperaMin}
            />

            <div className="rounded-2xl border border-line/10 bg-line/[0.03] p-4">
              <h3 className="text-[14px] font-semibold text-ink-50">Foto de la bolla de entrega</h3>
              {(bollas.length > 0 || bollasGuardadas?.length > 0) && (
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {(bollasGuardadas ?? []).map((f, index) => (
                    <a key={f.id} href={f.archivoUrl} target="_blank" rel="noreferrer" className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-line/10 text-ink-300">
                      {f.archivoUrl && !f.archivoUrl.toLowerCase().includes(".pdf") ? <img src={f.archivoUrl} alt={`Foto subida ${index + 1}`} className="h-full w-full object-cover" /> : <FileTextIcon className="h-6 w-6" />}
                    </a>
                  ))}
                  {bollas.map((file, index) => (
                    <div key={`${file.name}-${index}`} className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-line/10 text-ink-300" title={file.name}>
                      {file.type.startsWith("image/") ? <img src={miniaturas[index]} alt={`Foto ${index + 1}`} className="h-full w-full object-cover" /> : <FileTextIcon className="h-6 w-6" />}
                      {subidasRef.current.has(file) ? (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                          <Spinner className="h-5 w-5" />
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={saving}
                          aria-label="Quitar foto"
                          onClick={() => setBollas((prev) => prev.filter((_, i) => i !== index))}
                          className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                        >
                          <CloseIcon className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <CameraPickButton
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line/20 px-4 py-2 text-[13px] font-medium text-ink-50 transition hover:bg-line/10"
                  label={totalBollas > 0 ? "Tomar otra foto" : "Tomar foto"}
                  onChange={addBollas}
                  disabled={saving}
                  contexto={{ recordId: record.id, tipo: "FOTO_ENTREGA", subir: true }}
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line/20 px-4 py-2 text-[13px] font-medium text-ink-50 transition hover:bg-line/10">
                  <PaperclipIcon className="h-4 w-4" />
                  {totalBollas > 0 ? "Elegir otro archivo" : "Elegir foto o archivo"}
                  <input type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={addBollas} disabled={saving} />
                </label>
              </div>
              {faltaFoto && <p className="mt-2 text-[12px] text-warning-500">{t("bolla.required")}</p>}
            </div>

            <div className="rounded-2xl border border-line/10 bg-line/[0.03] p-4">
              <h3 className="mb-3 text-[14px] font-semibold text-ink-50">Peajes y carburante</h3>
              <FaltantesSwitches
                record={{ ...record, faltantes: { ...record.faltantes, litrosEstimados: record.faltantes?.litrosEstimados } }}
                values={declared}
                onToggle={(field, value) => setDeclared((prev) => ({ ...prev, [field]: value }))}
                onAll={(fields) => setDeclared((prev) => ({ ...prev, ...Object.fromEntries(fields.map((f) => [f, true])) }))}
                disabled={saving}
                sinTextos
                upload={{ submitsRef, onSaved: recargarServicio }}
              />
            </div>

            <Textarea
              id="cierre-comentarios"
              label="Comentarios (opcional)"
              rows={2}
              value={comentarios}
              onChange={(e) => setComentarios(e.target.value)}
            />

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button variant="ghost" className="sm:w-auto sm:px-6" disabled={saving} onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" className="sm:w-auto sm:px-6" loading={saving} disabled={faltaNombre || faltaFoto}>
                Terminar servicio
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

// Sin retiro confirmado no se termina: en su lugar se abre el retiro. El contexto en falso es porque esta ventana puede abrirse
// desde la pantalla de un servicio, que ya va superpuesta.
export const CerrarServicioModal = (props) =>
  props.record.retiroPendiente ? (
    <OverlayAbiertoContext.Provider value={false}>
      <RetiroModal
        record={props.record}
        onDismiss={props.onClose}
        onDone={() => {
          props.onDone?.();
          props.onClose();
        }}
      />
    </OverlayAbiertoContext.Provider>
  ) : (
    <FormularioCierre {...props} />
  );
