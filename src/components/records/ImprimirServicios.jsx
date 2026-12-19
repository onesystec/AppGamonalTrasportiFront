import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { parseApiError } from "../../lib/api";
import { RECORD_STATUS_LABELS, TIPO_ARCHIVO_LABELS } from "../../lib/constants";
import { formatRomeDateTime } from "../../lib/format";
import { listRecordFilesRequest } from "../../lib/records.api";
import { AREAS_BY_KEY, classifyRecord } from "../../lib/recordAreas";
import { Alert } from "../ui/Alert";
import { Spinner } from "../ui/Spinner";

const esPdf = (url) => url?.split("?")[0].toLowerCase().endsWith(".pdf");
const ID_ZONA_IMPRESION = "zona-impresion";

// Al imprimir solo sale la zona de las hojas (la pantalla de la app se oculta). Las fotos van cada una en una hoja completa.
const estiloImpresion = (horizontal) => `
@page { size: A4 ${horizontal ? "landscape" : "portrait"}; margin: 10mm; }
@media print {
  body > *:not(#${ID_ZONA_IMPRESION}) { display: none !important; }
  #${ID_ZONA_IMPRESION} { position: static !important; background: #fff !important; overflow: visible !important; }
  #${ID_ZONA_IMPRESION} .no-imprimir { display: none !important; }
  #${ID_ZONA_IMPRESION} .area-hojas { padding: 0 !important; background: #fff !important; overflow: visible !important; }
  #${ID_ZONA_IMPRESION} .hoja { box-shadow: none !important; margin: 0 !important; width: auto !important; min-height: 0 !important; padding: 0 !important; }
  #${ID_ZONA_IMPRESION} .hoja-foto { height: ${horizontal ? "190mm" : "277mm"} !important; overflow: hidden; page-break-before: always; break-before: page; }
  #${ID_ZONA_IMPRESION} .fila-fuera { display: none !important; }
  #${ID_ZONA_IMPRESION} tr { page-break-inside: avoid; }
}`;

const fechaCorta = (v) => (v ? formatRomeDateTime(v).split(",")[0] : "");
const horaCorta = (v) => (v ? formatRomeDateTime(v).split(",")[1]?.trim() ?? "" : "");
const nombreChofer = (r) => [r.driver?.nombre, r.driver?.apellido].filter(Boolean).join(" ");
const estadoLabel = (r) => RECORD_STATUS_LABELS[r.estado] ?? r.estado;

// Una linea por servicio, siempre las mismas columnas (sirve para la hoja y para el Excel).
const COLUMNAS = [
  ["Data", (r) => fechaCorta(r.fechaServicio)],
  ["Magazzino", (r) => AREAS_BY_KEY[classifyRecord(r)]?.label ?? ""],
  ["Cliente", (r) => r.client?.nombre ?? ""],
  ["Destinacion", (r) => r.destinazione ?? ""],
  ["ETA", (r) => horaCorta(r.eta)],
  ["Km", (r) => (r.kilometros != null ? String(r.kilometros) : "")],
  ["Chofer", nombreChofer],
  ["Medio", (r) => (r.vehicle?.targa && r.vehicle.targa !== "SIN-ASIGNAR" ? r.vehicle.targa : "")],
  ["Shipment", (r) => r.shipment || r.codigo || ""],
  ["Order", (r) => r.orderNumero ?? ""],
  ["Zona", (r) => r.extrasPiazzaZona ?? ""],
  ["Estado", estadoLabel],
];

const aCsv = (records) => {
  const celda = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const extra = [["Salida", (r) => r.salida?.direccion ?? ""]];
  const cols = [...COLUMNAS, ...extra];
  return [cols.map(([n]) => celda(n)).join(";"), ...records.map((r) => cols.map(([, f]) => celda(f(r))).join(";"))].join("\r\n");
};

const descargarCsv = (nombre, contenido) => {
  const url = URL.createObjectURL(new Blob([`\uFEFF${contenido}`], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
};

const HojaFoto = ({ record, foto, n, total, horizontal }) => (
  <div className={`hoja hoja-foto mx-auto mb-4 flex ${horizontal ? "h-[210mm] w-[297mm]" : "h-[297mm] w-[210mm]"} flex-col bg-white p-[10mm] text-neutral-900 shadow-lg`}>
    <p className="shrink-0 pb-2 text-[12px] font-semibold">
      Servicio {record.shipment || record.codigo} · {record.client?.nombre ?? "Sin cliente"} · {TIPO_ARCHIVO_LABELS[foto.tipoArchivo] ?? foto.tipoArchivo} ({n}/{total})
    </p>
    <div className="flex min-h-0 flex-1 items-center justify-center">
      {esPdf(foto.archivoUrl) ? (
        <a href={foto.archivoUrl} target="_blank" rel="noreferrer" className="text-[13px] underline">Archivo PDF: abrir</a>
      ) : (
        <img src={foto.archivoUrl} alt="" className="max-h-full max-w-full object-contain" />
      )}
    </div>
  </div>
);

// Vista previa vertical (A4) de los servicios, una linea por servicio. Se pueden quitar servicios con las casillas, elegir "solo servicios"
// o "servicios + fotos" (cada foto en una hoja completa) y desde aqui imprimir, guardar el PDF o bajar el Excel. cargar() devuelve los servicios.
export const ImprimirServicios = ({ titulo, cargar, onClose }) => {
  const [records, setRecords] = useState(null);
  const [error, setError] = useState("");
  const [modo, setModo] = useState("servicios");
  const [fueraIds, setFueraIds] = useState(() => new Set());
  const [busqueda, setBusqueda] = useState("");
  const [fotos, setFotos] = useState(null);
  const [cargandoFotos, setCargandoFotos] = useState(false);
  const [horizontal, setHorizontal] = useState(false);

  useEffect(() => {
    let activo = true;
    cargar()
      .then((lista) => activo && setRecords(lista))
      .catch((err) => activo && setError(parseApiError(err).message));
    return () => {
      activo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  // Las fotos solo se piden al elegir "servicios + fotos".
  useEffect(() => {
    if (modo !== "fotos" || !records || fotos) return undefined;
    let activo = true;
    setCargandoFotos(true);
    (async () => {
      const mapa = new Map();
      for (let i = 0; i < records.length; i += 4) {
        const tanda = await Promise.all(
          records.slice(i, i + 4).map(async (r) => {
            const files = await listRecordFilesRequest(r.id).catch(() => []);
            return [r.id, files.filter((f) => f.tipoArchivo === "BOLLA" || f.tipoArchivo === "FOTO_ENTREGA")];
          }),
        );
        tanda.forEach(([id, lista]) => mapa.set(id, lista));
      }
      if (activo) {
        setFotos(mapa);
        setCargandoFotos(false);
      }
    })();
    return () => {
      activo = false;
    };
  }, [modo, records, fotos]);

  const q = busqueda.trim().toLowerCase();
  const visibles = useMemo(
    () => (records ?? []).filter((r) => !q || COLUMNAS.some(([, f]) => String(f(r)).toLowerCase().includes(q))),
    [records, q],
  );
  const elegidos = (records ?? []).filter((r) => !fueraIds.has(r.id));
  const alternar = (ids) =>
    setFueraIds((prev) => {
      const next = new Set(prev);
      const todosFuera = ids.every((id) => next.has(id));
      ids.forEach((id) => (todosFuera ? next.delete(id) : next.add(id)));
      return next;
    });
  const todosElegidos = visibles.length > 0 && visibles.every((r) => !fueraIds.has(r.id));

  const imprimir = (nombreArchivo) => {
    const anterior = document.title;
    if (nombreArchivo) document.title = nombreArchivo;
    window.print();
    document.title = anterior;
  };
  const BOTON = "rounded-full px-4 py-1.5 text-[13px] font-semibold disabled:opacity-40";

  return createPortal(
    <div id={ID_ZONA_IMPRESION} className="fixed inset-0 z-[100] flex flex-col bg-neutral-800" role="dialog" aria-modal="true" aria-label="Vista previa de impresion">
      <style>{estiloImpresion(horizontal)}</style>
      <div className="no-imprimir flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 bg-neutral-900 px-4 py-3 text-white">
        <p className="mr-auto text-[14px] font-semibold">
          {titulo}
          {records && <span className="ml-2 font-normal text-neutral-300">· {elegidos.length} de {records.length}</span>}
        </p>
        <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar servicio" className="w-40 rounded-full bg-white/10 px-3 py-1.5 text-[13px] text-white placeholder:text-neutral-400" />
        <div className="flex overflow-hidden rounded-full bg-white/10" role="group" aria-label="Contenido">
          {[
            ["servicios", "Solo servicios"],
            ["fotos", "Servicios + fotos"],
          ].map(([k, label]) => (
            <button key={k} type="button" aria-pressed={modo === k} onClick={() => setModo(k)} className={`px-3 py-1.5 text-[13px] font-semibold ${modo === k ? "bg-accent-500" : ""}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex overflow-hidden rounded-full bg-white/10" role="group" aria-label="Orientacion">
          {[
            [false, "Vertical"],
            [true, "Horizontal"],
          ].map(([h, label]) => (
            <button key={label} type="button" aria-pressed={horizontal === h} onClick={() => setHorizontal(h)} className={`px-3 py-1.5 text-[13px] font-semibold ${horizontal === h ? "bg-accent-500" : ""}`}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" disabled={!elegidos.length || cargandoFotos} onClick={() => imprimir()} className={`${BOTON} bg-accent-500`}>
          Imprimir
        </button>
        <button type="button" disabled={!elegidos.length || cargandoFotos} onClick={() => imprimir(`servicios-${titulo}`)} title="En el dialogo elige Guardar como PDF" className={`${BOTON} bg-white/15`}>
          PDF
        </button>
        <button type="button" disabled={!elegidos.length} onClick={() => descargarCsv("servicios.csv", aCsv(elegidos))} className={`${BOTON} bg-white/15`}>
          Excel
        </button>
        <button type="button" onClick={onClose} className={`${BOTON} bg-white/15`}>
          Cerrar
        </button>
      </div>
      <div className="area-hojas min-h-0 flex-1 overflow-y-auto p-4">
        <Alert>{error}</Alert>
        {!records && !error && (
          <div className="flex flex-col items-center gap-2 py-10 text-[13px] text-neutral-300">
            <Spinner />
            Cargando servicios…
          </div>
        )}
        {records?.length === 0 && <p className="py-10 text-center text-[13px] text-neutral-300">No hay servicios para imprimir.</p>}
        {records?.length > 0 && (
          <div className={`hoja mx-auto mb-4 bg-white p-[8mm] text-neutral-900 shadow-lg ${horizontal ? "min-h-[210mm] w-[297mm]" : "min-h-[297mm] w-[210mm]"}`}>
            <h2 className="border-b-2 border-neutral-900 pb-1 text-[15px] font-bold">{titulo}</h2>
            <table className={`mt-2 w-full table-fixed border-collapse leading-tight ${horizontal ? "text-[11px]" : "text-[8.5px]"}`}>
              <thead>
                <tr className="border-b border-neutral-500 text-left uppercase text-neutral-600">
                  <th className="no-imprimir w-5 py-1">
                    <input type="checkbox" checked={todosElegidos} onChange={() => alternar(visibles.map((r) => r.id))} aria-label="Elegir todos" />
                  </th>
                  {COLUMNAS.map(([n]) => (
                    <th key={n} className="py-1 pr-1 align-bottom">{n}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibles.map((r) => (
                  <tr key={r.id} className={`border-b border-neutral-200 ${fueraIds.has(r.id) ? "fila-fuera opacity-40" : ""}`}>
                    <td className="no-imprimir py-1">
                      <input type="checkbox" checked={!fueraIds.has(r.id)} onChange={() => alternar([r.id])} aria-label={`Elegir ${r.shipment || r.codigo}`} />
                    </td>
                    {COLUMNAS.map(([n, f]) => (
                      <td key={n} className="break-words py-1 pr-1 align-top">
                        {f(r) || "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {modo === "fotos" && cargandoFotos && (
          <div className="no-imprimir flex items-center justify-center gap-2 py-4 text-[13px] text-neutral-300">
            <Spinner /> Preparando fotos…
          </div>
        )}
        {modo === "fotos" &&
          fotos &&
          elegidos.map((r) =>
            (fotos.get(r.id) ?? []).map((f, i, arr) => <HojaFoto key={f.id} record={r} foto={f} n={i + 1} total={arr.length} horizontal={horizontal} />),
          )}
        {modo === "fotos" && fotos && !elegidos.some((r) => (fotos.get(r.id) ?? []).length) && (
          <p className="no-imprimir py-4 text-center text-[13px] text-neutral-300">Los servicios elegidos no tienen fotos.</p>
        )}
      </div>
    </div>,
    document.body,
  );
};
