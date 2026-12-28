import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Alert } from "../../components/ui/Alert";
import { BackLink } from "../../components/ui/BackLink";
import { Button } from "../../components/ui/Button";
import { GlassCard } from "../../components/ui/GlassCard";
import { SearchableSelect } from "../../components/ui/SearchableSelect";
import { SlideOverPanel } from "../../components/ui/SlideOverPanel";
import { Textarea } from "../../components/ui/Textarea";
import { useAuth } from "../../context/AuthContext";
import { parseApiError } from "../../lib/api";
import { detectarServicio } from "../../lib/detectarServicio";
import { userAreaKeys } from "../../lib/roles";
import { guardarBorradorPendiente } from "../../lib/guardarBorrador";
import { updateRecordRequest } from "../../lib/records.api";
import { leerTextoRequest } from "../../lib/solicitudes.api";
import { listUsersRequest } from "../../lib/users.api";
import { formatFechaHora, notifySolicitudesChanged } from "../../lib/solicitudes";

const MAGAZZINI_KEY = "magazzini-propios";
// Las 2 zonas con salida fija (Milano y Roma); cada magazzino fijo es un tipo de servicio de esa zona.
const ZONAS = {
  MILANO: { label: "Milano", fijos: { DHL_MILANO: "DHL", AB_SERVICE: "AB Service", EXTRA_PIAZZA_MILANO: "Extras Piazza" } },
  ROMA: { label: "Roma", fijos: { DHL_ROMA: "DHL", EXTRA_PIAZZA_ROMA: "Extras Piazza" } },
};
const zonaDe = (clave) => (Object.entries(ZONAS).find(([, z]) => clave in z.fijos) ?? [null])[0];

// area: donde se abre el formulario real; tipo: el que entiende el servidor (Extra Piazza va por zona).
const SERVICIOS = {
  DHL_MILANO: { label: "DHL Milano", area: "dhl-milano" },
  DHL_ROMA: { label: "DHL Roma", area: "dhl-roma" },
  AB_SERVICE: { label: "AB Service", area: "ab-service" },
  EXTRA_PIAZZA_MILANO: { label: "Extra Piazza Milano", area: "piazza-milano", tipo: "EXTRA_PIAZZA", zonaExtra: "MILANO" },
  EXTRA_PIAZZA_ROMA: { label: "Extra Piazza Roma", area: "piazza-roma", tipo: "EXTRA_PIAZZA", zonaExtra: "ROMA" },
};

// Nuevo servicio: se pega el texto recibido (todo en italiano), el sistema reconoce el tipo y abre el formulario ya relleno.
// No se guarda nada hasta crear el servicio (o dejarlo como pendiente desde el formulario).
export const ServicioDesdeTextoPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isPrivileged = user?.cargo === "OWNER" || user?.cargo === "ADMIN";
  const closeTo = "/records";

  // Cada uno crea en sus areas (el Owner, en todas).
  const areasUsuario = userAreaKeys(user);
  const permitidos = Object.entries(SERVICIOS).filter(([, s]) => areasUsuario === null || areasUsuario.includes(s.area));
  const [texto, setTexto] = useState("");
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState("");
  const [repetido, setRepetido] = useState(null); // { borrador, area, duplicados }
  // Autista opcional: elegido aqui, el servicio queda asignado al crearlo.
  const [autisti, setAutisti] = useState([]);
  const [autista, setAutista] = useState("");
  const [sinAsignarse, setSinAsignarse] = useState(""); // creada pero no se pudo asignar: el motivo
  useEffect(() => {
    listUsersRequest()
      .then((users) =>
        setAutisti(
          users
            .filter((u) => u.estado === "ACTIVO" && u.cargo !== "CLIENTE" && u.nombre !== "Sin asignar")
            .map((u) => ({ value: u.id, label: `${u.nombre} ${u.apellido}`.trim() }))
        )
      )
      .catch(() => {}); // Sin la lista se crea igual, sin asignar.
  }, []);
  // Magazzino marcado (clave de un servicio o id de uno propio). Los propios se guardan en este navegador: cada uno apunta a un tipo existente.
  const [elegido, setElegido] = useState(null);
  const [zonaElegida, setZonaElegida] = useState(null);
  const [propios, setPropios] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(MAGAZZINI_KEY) ?? "[]");
    } catch {
      return [];
    }
  });
  const [creando, setCreando] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevoBase, setNuevoBase] = useState("");
  const guardarPropios = (lista) => {
    setPropios(lista);
    try {
      localStorage.setItem(MAGAZZINI_KEY, JSON.stringify(lista));
    } catch {
      /* sin almacenamiento: queda solo mientras la pagina siga abierta */
    }
  };
  const propiosVisibles = propios.filter((m) => permitidos.some(([k]) => k === m.base));

  // La consegna se crea de una vez como pendiente (sin asignar): lo que falte se completa o corrige despues, desde Registri.
  const crearConsegna = async (borrador) => {
    setLeyendo(true);
    setError("");
    let creada;
    try {
      creada = await guardarBorradorPendiente(borrador);
      notifySolicitudesChanged();
    } catch (err) {
      setError(parseApiError(err).message);
      setLeyendo(false);
      return;
    }
    if (autista) {
      try {
        if (!creada?.recordId) throw new Error("la consegna è rimasta tra le richieste in sospeso");
        await updateRecordRequest(creada.recordId, { driverId: autista });
      } catch (err) {
        // La consegna ya existe: no se vuelve a crear, se avisa que falta asignarla.
        setSinAsignarse(err.response ? parseApiError(err).message : err.message);
        setRepetido(null);
        setLeyendo(false);
        return;
      }
    }
    navigate(closeTo, { replace: true });
  };

  const leer = async (clave, magazzino = null) => {
    const servicio = SERVICIOS[clave];
    setLeyendo(true);
    setError("");
    setRepetido(null);
    try {
      const d = await leerTextoRequest(servicio.tipo ?? clave, texto, servicio.zonaExtra);
      // Misma forma que una solicitud, sin id: todavia no existe en el servidor.
      const borrador = {
        borrador: true,
        servicio: servicio.tipo ?? clave,
        zona: servicio.zonaExtra ?? null,
        servicioLabel: servicio.label,
        cliente: d.cliente ?? "",
        destinazione: d.ciudad ?? "",
        calle: d.calle ?? "",
        cap: d.cap ?? "",
        pais: d.pais ?? "",
        fechaHora: d.eta,
        etaPendiente: !d.eta,
        shipment: d.shipment ?? "",
        orderNumero: d.orderNumero ?? "",
        tipoPedido: d.tipoPedido ?? "",
        aplicativo: d.aplicativo ?? "",
        ritiro: d.ritiro ?? "",
        // Giro: una parada por linea de la lista del mensaje.
        paradas: d.paradas ?? [],
        codigo: d.codigo ?? "",
        // Extra Piazza: al guardar se confirma la lectura y el sistema aprende de lo que quedo.
        lecturaId: d.lecturaId ?? null,
        km: d.km ?? null,
        descripcion: magazzino ? `Magazzino: ${magazzino}\n${d.descripcion ?? ""}` : d.descripcion,
        mercancia: d.mercancia ?? null,
        avisos: d.avisos ?? [],
      };
      if (d.duplicados?.length) setRepetido({ borrador, duplicados: d.duplicados });
      else await crearConsegna(borrador);
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLeyendo(false);
    }
  };

  const detectada = texto.trim() ? detectarServicio(texto) : null;
  // Zona activa: la que se toco o, si no, la del tipo que parece ser el texto.
  const detectadaPermitida = permitidos.some(([k]) => k === detectada) ? detectada : null;
  const zonaActual = zonaElegida ?? zonaDe(detectadaPermitida);
  const tiposDeLaZona = zonaActual ? Object.keys(ZONAS[zonaActual].fijos).filter((k) => permitidos.some(([p]) => p === k)) : [];
  const opcionesMagazzino = [
    ...tiposDeLaZona.map((k) => ({ id: k, nombre: ZONAS[zonaActual].fijos[k] })),
    ...propiosVisibles.filter((m) => zonaDe(m.base) === zonaActual),
  ];
  const crear = () => {
    const propio = propiosVisibles.find((m) => m.id === elegido);
    if (propio) return leer(propio.base, propio.nombre);
    const clave = elegido ?? (zonaElegida ? null : detectadaPermitida);
    if (clave) leer(clave);
  };
  const guardarNuevo = () => {
    const nombre = nuevoNombre.trim();
    const base = (nuevoBase && zonaDe(nuevoBase) === zonaActual ? nuevoBase : tiposDeLaZona[0]) || null;
    if (!nombre || !base) return;
    const m = { id: `m-${Date.now()}`, nombre, base };
    guardarPropios([...propios, m]);
    setElegido(m.id);
    setNuevoNombre("");
    setCreando(false);
  };

  if (!isPrivileged) return <Navigate to="/" replace />;

  return (
    <SlideOverPanel closeTo={closeTo}>
      <div className="flex flex-col gap-5">
        <div>
          <BackLink to={closeTo} className="text-[13px] font-medium text-accent-400 hover:text-accent-300">
            &larr; Registri
          </BackLink>
        </div>

        <div>
          <h1 className="text-[24px] font-semibold text-ink-50">Nuova consegna</h1>
          <p className="mt-1 text-[14px] text-ink-300">Incolla il testo ricevuto e scegli l'autista per assegnarla subito. Poi completi o correggi i dati da Registri.</p>
        </div>

        <GlassCard>
          {/* Dos botones rapidos (Milano / Roma); al elegir uno se despliegan sus magazzini. El "+" agrega uno propio. */}
          <p className="text-[13px] font-medium text-ink-300">Zona</p>
          <div className="mt-2 flex gap-2">
            {Object.entries(ZONAS).map(([zk, z]) => {
              const activa = zonaActual === zk;
              return (
                <button
                  key={zk}
                  type="button"
                  aria-pressed={activa}
                  onClick={() => {
                    setZonaElegida(zk);
                    setElegido(null);
                    setCreando(false);
                  }}
                  className={`rounded-full border px-5 py-1.5 text-[13px] font-semibold uppercase tracking-wide transition ${
                    activa ? "border-accent-500 bg-accent-500 text-slate-950" : "border-line/25 text-ink-100 hover:bg-line/10"
                  }`}
                >
                  {z.label}
                </button>
              );
            })}
          </div>
          {zonaActual && (
            <>
              <p className="mt-4 text-[13px] font-medium text-ink-300">Magazzino</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {opcionesMagazzino.map((m) => {
                  const marcado = (elegido ?? (zonaElegida ? null : detectadaPermitida)) === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={marcado}
                      onClick={() => setElegido(m.id)}
                      className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition ${
                        marcado ? "border-accent-500 bg-accent-500 text-slate-950" : "border-line/25 text-ink-100 hover:bg-line/10"
                      }`}
                    >
                      {m.nombre}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-label="Crear un magazzino nuevo"
                  title="Crear un magazzino nuevo"
                  onClick={() => setCreando((v) => !v)}
                  className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full border border-dashed border-line/40 text-[18px] leading-none text-ink-100 transition hover:bg-line/10"
                >
                  +
                </button>
              </div>
            </>
          )}
          {creando && zonaActual && (
            <div className="mt-3 flex flex-wrap items-end gap-2 rounded-2xl border border-line/15 p-3">
              <label className="flex min-w-[160px] flex-1 flex-col gap-1 text-[12px] text-ink-300">
                Nombre del magazzino
                <input
                  value={nuevoNombre}
                  onChange={(e) => setNuevoNombre(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && guardarNuevo()}
                  autoFocus
                  placeholder="Ej. Magazzino Lodi"
                  className="rounded-xl border border-line/20 bg-transparent px-3 py-2 text-[13px] text-ink-50 outline-none focus:border-accent-500/60"
                />
              </label>
              <label className="flex flex-col gap-1 text-[12px] text-ink-300">
                Tipo de servicio
                <select
                  value={nuevoBase && zonaDe(nuevoBase) === zonaActual ? nuevoBase : tiposDeLaZona[0] ?? ""}
                  onChange={(e) => setNuevoBase(e.target.value)}
                  className="rounded-xl border border-line/20 bg-transparent px-3 py-2 text-[13px] text-ink-50 outline-none [&>option]:bg-slate-900"
                >
                  {tiposDeLaZona.map((clave) => (
                    <option key={clave} value={clave}>{ZONAS[zonaActual].fijos[clave]}</option>
                  ))}
                </select>
              </label>
              <button type="button" onClick={guardarNuevo} disabled={!nuevoNombre.trim()} className="rounded-full bg-accent-500 px-4 py-2 text-[13px] font-semibold text-slate-950 disabled:opacity-40">
                Guardar
              </button>
            </div>
          )}
          <Alert>{error}</Alert>
          <div className="mt-3">
            <Textarea
              id="texto"
              label="Incolla qui il testo"
              placeholder="Shipments: Customer ... Shipment # ... ETA ... Ship To City ... Order # ..."
              rows={6}
              autoFocus
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value);
                setRepetido(null);
              }}
            />
          </div>
          <div className="mt-3">
            <SearchableSelect
              id="autista"
              label="Autista (facoltativo)"
              placeholder="Cerca un autista"
              options={autisti}
              value={autista}
              onChange={setAutista}
            />
          </div>
          {sinAsignarse ? (
            <div className="mt-4 rounded-2xl border border-danger-500/40 bg-danger-500/10 px-4 py-3 text-[13px] text-ink-100">
              <span className="block font-semibold text-danger-500">Consegna creata, ma non assegnata</span>
              <span className="mt-1 block text-ink-200">{sinAsignarse}</span>
              <button type="button" onClick={() => navigate(closeTo, { replace: true })} className="mt-2 text-[13px] font-semibold text-accent-400">
                Assegna da Registri
              </button>
            </div>
          ) : (
            <Button className="mt-4 w-full" onClick={crear} loading={leyendo} disabled={!texto.trim() || (!elegido && !(zonaElegida ? null : detectadaPermitida))}>
              {autista ? "Crea e assegna" : "Crea consegna"}
            </Button>
          )}
          {repetido && (
            <div className="mt-4 rounded-2xl border border-danger-500/40 bg-danger-500/10 px-4 py-3 text-[13px] text-ink-100">
              <span className="block font-semibold text-danger-500">Questo ordine sembra già caricato</span>
              {repetido.duplicados.map((d) => (
                <span key={`${d.tipo}-${d.id}`} className="mt-1 block text-ink-200">
                  {d.tipo === "SERVICIO" ? `Servizio ${d.codigo} (${d.estado}) del ${formatFechaHora(d.fecha)}` : `Richiesta in sospeso di ${d.cliente} del ${formatFechaHora(d.fecha)}`}
                </span>
              ))}
              <button type="button" onClick={() => crearConsegna(repetido.borrador)} className="mt-2 text-[13px] font-semibold text-accent-400">
                Crea comunque
              </button>
            </div>
          )}
        </GlassCard>
      </div>
    </SlideOverPanel>
  );
};
