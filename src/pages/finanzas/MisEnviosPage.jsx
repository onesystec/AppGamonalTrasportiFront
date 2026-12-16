import clsx from "clsx";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { MesSelector } from "../../components/chofer/MesSelector";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { PageLoader } from "../../components/ui/PageLoader";
import { SheetModal } from "../../components/ui/SheetModal";
import { ChevronLeftIcon, ChevronRightIcon, EuroIcon, FuelIcon, ReceiptIcon } from "../../components/ui/icons";
import { useAuth } from "../../context/AuthContext";
import { useDataRefresh } from "../../context/DataRefreshContext";
import { useT } from "../../i18n/index.jsx";
import { parseApiError } from "../../lib/api";
import { currentMonth, shiftMonth } from "../../lib/finanzas";
import { formatCurrency } from "../../lib/format";
import { TIPOS_ENVIO } from "../../lib/misEnvios";
import { deleteOtroGastoRequest, updateOtroGastoRequest } from "../../lib/otrosGastos.api";
import { Detalle, GastoForm } from "./OtrosGastosPage";

const ICONOS = { mancato: ReceiptIcon, carburante: FuelIcon, otros: EuroIcon };
const MESES_EN_GRAFICO = 6;

// "2026-12" -> "2026-12-31"
const finDeMes = (mes) => new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).toISOString().slice(0, 10);

const GastoMensual = ({ meses, month, onChange, total, cantidad }) => {
  const t = useT();
  const maximo = Math.max(1, ...meses.map((m) => m.total));
  return (
    <section className="glass-surface rounded-3xl p-5">
      <p className="text-[13px] font-medium text-ink-300">Gasto mensual</p>
      <p className="mt-1 text-[36px] font-semibold leading-tight text-ink-50">{formatCurrency(total)}</p>
      <p className="text-[13px] text-ink-400">{cantidad === 1 ? "1 envío" : `${cantidad} envíos`}</p>
      <div className="mt-4 flex items-end gap-2">
        {meses.map((m) => (
          <button key={m.mes} type="button" onClick={() => onChange(m.mes)} aria-label={`${t(`month.${Number(m.mes.slice(5, 7))}`)}: ${formatCurrency(m.total)}`} className="flex flex-1 flex-col items-center gap-1.5">
            <span className="flex h-16 w-full items-end">
              <span className={clsx("w-full rounded-md", m.mes === month ? "bg-accent-400" : "bg-line/15")} style={{ height: `${Math.max(6, (m.total / maximo) * 100)}%` }} />
            </span>
            <span className={clsx("text-[11px] uppercase", m.mes === month ? "font-semibold text-ink-50" : "text-ink-400")}>{t(`month.${Number(m.mes.slice(5, 7))}`).slice(0, 3)}</span>
          </button>
        ))}
      </div>
    </section>
  );
};

// Un gasto de "Otros" se puede corregir o borrar mientras no este reembolsado.
const OtroGastoModal = ({ gasto, onClose, onChanged }) => {
  const [editando, setEditando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const ejecutar = async (accion) => {
    setGuardando(true);
    setError("");
    setFieldErrors({});
    try {
      await accion();
      onChanged();
      onClose();
    } catch (err) {
      const parsed = parseApiError(err);
      setError(parsed.message);
      setFieldErrors(parsed.fieldErrors ?? {});
    } finally {
      setGuardando(false);
    }
  };

  return (
    <SheetModal open title="Otro gasto" onDismiss={onClose}>
      {editando ? (
        <GastoForm
          gasto={gasto}
          onSubmit={(fields, comprobante) => ejecutar(() => updateOtroGastoRequest(gasto.id, fields, comprobante))}
          onCancel={() => setEditando(false)}
          submitting={guardando}
          error={error}
          fieldErrors={fieldErrors}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <Alert>{error}</Alert>
          <Detalle g={gasto} />
          {gasto.estado !== "REEMBOLSADO" && (
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditando(true)}>{gasto.estado === "RECHAZADO" ? "Corregir" : "Editar"}</Button>
              <Button variant="ghost" loading={guardando} onClick={() => ejecutar(() => deleteOtroGastoRequest(gasto.id))}>Borrar</Button>
            </div>
          )}
        </div>
      )}
    </SheetModal>
  );
};

// "Ver mis envios" del chofer: un mes, tres opciones, el gasto mensual y la lista.
export const MisEnviosPage = () => {
  const location = useLocation();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tipo = TIPOS_ENVIO[params.get("tipo")] ? params.get("tipo") : "mancato";
  const month = params.get("mes") ?? currentMonth();
  const { version: versionMancato } = useDataRefresh("mancato");
  const { version: versionCombustible } = useDataRefresh("combustible");
  const [datos, setDatos] = useState(null); // { clave, filas }
  const [error, setError] = useState("");
  const [abierto, setAbierto] = useState(null);
  const [version, setVersion] = useState(0);

  const cambiar = useCallback(
    (cambios) => setParams({ tipo, mes: month, ...cambios }, { replace: true }),
    [setParams, tipo, month]
  );

  const clave = `${tipo}|${month}`;
  useEffect(() => {
    let cancelado = false;
    const desde = `${shiftMonth(month, 1 - MESES_EN_GRAFICO)}-01`;
    TIPOS_ENVIO[tipo]
      .cargar({ from: desde, to: finDeMes(month) }, user?.id)
      .then((filas) => {
        if (cancelado) return;
        setDatos({ clave: `${tipo}|${month}`, filas });
        setError("");
      })
      .catch((err) => !cancelado && setError(parseApiError(err).message));
    return () => {
      cancelado = true;
    };
  }, [tipo, month, user?.id, version, versionMancato, versionCombustible]);

  const filas = datos?.clave === clave ? datos.filas : null;
  const delMes = (filas ?? []).filter((f) => f.fecha.startsWith(month)).sort((a, b) => `${b.fecha} ${b.hora ?? ""}`.localeCompare(`${a.fecha} ${a.hora ?? ""}`));
  // Un rechazado no cuenta como gasto.
  const sumar = (lista) => Math.round(lista.filter((f) => !f.rechazado).reduce((s, f) => s + f.monto, 0) * 100) / 100;
  const meses = Array.from({ length: MESES_EN_GRAFICO }, (_, i) => {
    const mes = shiftMonth(month, i + 1 - MESES_EN_GRAFICO);
    return { mes, total: sumar((filas ?? []).filter((f) => f.fecha.startsWith(mes))) };
  });
  const Icono = ICONOS[tipo];

  const fila = (f) => (
    <>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-500/15 text-accent-400">
        <Icono className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[15px] font-medium text-ink-50">{f.titulo}</span>
        <span className="block truncate text-[12px] text-ink-300">
          {f.fecha.slice(8)}/{f.fecha.slice(5, 7)}
          {f.hora ? ` · ${f.hora}` : ""}
          {f.detalle ? ` · ${f.detalle}` : ""}
        </span>
        {f.rechazado && <span className="block text-[12px] font-semibold text-danger-500">Rechazado</span>}
      </span>
      <span className="shrink-0 text-[15px] font-semibold text-ink-50">{formatCurrency(f.monto)}</span>
      <ChevronRightIcon className="h-4 w-4 shrink-0 text-ink-400" />
    </>
  );
  const claseFila = "flex w-full items-center gap-3 py-3";

  return (
    <div className="flex flex-col gap-4">
      <Link to="/finanzas" className="flex items-center gap-1 self-start text-[14px] font-medium text-accent-400">
        <ChevronLeftIcon className="h-4 w-4" />
        Mis gastos
      </Link>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[24px] font-semibold text-ink-50">Mis envíos</h1>
        <MesSelector month={month} onChange={(mes) => cambiar({ mes })} />
      </div>

      <div className="glass-surface-sm grid grid-cols-3 gap-1 rounded-2xl p-1" role="tablist">
        {Object.entries(TIPOS_ENVIO).map(([id, { nombre }]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tipo === id}
            onClick={() => cambiar({ tipo: id })}
            className={clsx("rounded-xl py-3 text-[14px] font-semibold transition", tipo === id ? "bg-brand text-white" : "text-ink-300")}
          >
            {nombre}
          </button>
        ))}
      </div>

      <Alert>{error}</Alert>
      {!filas && !error && <PageLoader />}
      {filas && (
        <>
          <GastoMensual meses={meses} month={month} onChange={(mes) => cambiar({ mes })} total={sumar(delMes)} cantidad={delMes.length} />
          {delMes.length === 0 ? (
            <p className="py-6 text-center text-[14px] text-ink-400">No hay envíos en este mes.</p>
          ) : (
            <ul className="glass-surface flex flex-col divide-y divide-line/10 rounded-3xl px-3">
              {delMes.map((f) => (
                <li key={f.id}>
                  {tipo === "otros" ? (
                    <button type="button" onClick={() => setAbierto(f.original)} className={claseFila}>
                      {fila(f)}
                    </button>
                  ) : (
                    <Link to={`/finanzas/${tipo === "carburante" ? "combustible" : "mancato"}/${f.id}`} state={{ backgroundLocation: location }} className={claseFila}>
                      {fila(f)}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {abierto && <OtroGastoModal gasto={abierto} onClose={() => setAbierto(null)} onChanged={() => setVersion((v) => v + 1)} />}
    </div>
  );
};
