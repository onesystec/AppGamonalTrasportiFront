import clsx from "clsx";
import { useState } from "react";
import { Alert } from "../../../components/ui/Alert";
import { Button } from "../../../components/ui/Button";
import { CameraPickButton } from "../../../components/ui/CameraPickButton";
import { FilePickButton } from "../../../components/ui/FilePickButton";
import { TextField } from "../../../components/ui/TextField";
import { parseCosto, romeToday } from "../../../lib/mancato";
import { normalizarTarga } from "./formularioInicial";
import { VistaComprobante } from "./VistaComprobante";

const BOTON_CAMBIAR = "flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-line/15 py-3 text-[14px] font-medium text-ink-200";

// Vista previa: se ve y se comporta igual en los tres formularios; los campos los pone cada uno.
export const RevisionGasto = ({ formulario, inicial, foto, vista, vehiculos, metodos, onEnviar, onRepetir, onElegirOtro, enviando, error, fieldErrors }) => {
  const [form, setForm] = useState(inicial.form);
  const [dudosos, setDudosos] = useState(inicial.dudosos);
  const [errores, setErrores] = useState({});
  // Los calculados se rellenan solos hasta que vienen en el ticket o alguien los escribe.
  const [fijos, setFijos] = useState(() => new Set(Object.keys(formulario.calculados ?? {}).filter((id) => inicial.form[id])));

  const calculado = (id) => !fijos.has(id) && Boolean(formulario.calculados?.[id]);
  const valorDe = (id) => (calculado(id) ? formulario.calculados[id](form) : form[id]);

  const cambiar = (id, valor) => {
    if (formulario.calculados?.[id]) setFijos((prev) => new Set([...prev, id]));
    setForm((prev) => ({ ...prev, [id]: valor }));
    setDudosos((prev) => new Set([...prev].filter((d) => d !== id)));
  };

  const validar = (e) => {
    e.preventDefault();
    const next = {};
    for (const c of formulario.filas.flat()) {
      const valor = String(valorDe(c.id)).trim();
      if (!c.opcional && !valor) next[c.id] = "Falta este dato";
      else if (c.decimal && valor && parseCosto(valor) == null) next[c.id] = "Ingresa un número mayor a 0";
    }
    setErrores(next);
    if (Object.keys(next).length === 0) onEnviar(Object.fromEntries(Object.keys(form).map((id) => [id, valorDe(id)])));
  };

  const errorDe = (id) => errores[id] ?? (Array.isArray(fieldErrors[id]) ? fieldErrors[id][0] : fieldErrors[id]);

  const campo = (c) => {
    const nota = calculado(c.id) && valorDe(c.id) ? " (calculado)" : c.opcional ? " (opcional)" : "";
    const comun = { id: c.id, label: `${c.label}${nota}`, value: valorDe(c.id), error: errorDe(c.id), onChange: (e) => cambiar(c.id, e.target.value) };
    if (c.decimal) return <TextField {...comun} inputMode="decimal" placeholder="0,00" onChange={(e) => cambiar(c.id, e.target.value.replace(/[^\d.,]/g, ""))} />;
    if (c.targa) return <TextField {...comun} list="gastos-targas" autoComplete="off" onChange={(e) => cambiar(c.id, normalizarTarga(e.target.value))} />;
    if (c.lista) return <TextField {...comun} list={c.lista} autoComplete="off" />;
    return <TextField {...comun} type={c.type} max={c.type === "date" ? romeToday() : undefined} />;
  };

  return (
    <form onSubmit={validar} className="flex flex-col gap-4" noValidate>
      <VistaComprobante foto={foto} vista={vista} className="max-h-72 w-full bg-line/5" />
      <p className="text-[13px] text-ink-300">
        Revisa los datos antes de enviar. {dudosos.size > 0 && <span className="font-medium text-warning-500">Los que están en amarillo necesitan tu atención.</span>}
      </p>
      <Alert>{error}</Alert>

      {formulario.filas.map((fila) => (
        <div key={fila[0].id} className={clsx("grid gap-3", fila.length > 1 ? "grid-cols-2 items-start" : "grid-cols-1")}>
          {fila.map((c) => (
            <div key={c.id} className={clsx("min-w-0", dudosos.has(c.id) && "rounded-2xl border border-warning-500 bg-warning-500/10 p-2")}>
              {campo(c)}
            </div>
          ))}
        </div>
      ))}
      <datalist id="gastos-targas">
        {vehiculos.map((v) => (
          <option key={v.id} value={v.targa} />
        ))}
      </datalist>
      <datalist id="gastos-metodos">
        {metodos.map((m) => (
          <option key={m.nombre} value={m.nombre} />
        ))}
      </datalist>

      <div className="flex flex-col gap-2 pt-2">
        <Button type="submit" loading={enviando}>
          Confirmar y enviar
        </Button>
        {onElegirOtro ? (
          <FilePickButton onChange={onElegirOtro} disabled={enviando} className={BOTON_CAMBIAR}>
            Elegir otro archivo
          </FilePickButton>
        ) : (
          <CameraPickButton onChange={onRepetir} disabled={enviando} className={BOTON_CAMBIAR} label="Repetir foto" />
        )}
      </div>
    </form>
  );
};
