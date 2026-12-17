import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Alert } from "../../components/ui/Alert";
import { BackLink } from "../../components/ui/BackLink";
import { Button } from "../../components/ui/Button";
import { GlassCard } from "../../components/ui/GlassCard";
import { SlideOverPanel } from "../../components/ui/SlideOverPanel";
import { Textarea } from "../../components/ui/Textarea";
import { useAuth } from "../../context/AuthContext";
import { parseApiError } from "../../lib/api";
import { detectarServicio } from "../../lib/detectarServicio";
import { userAreaKeys } from "../../lib/roles";
import { AREAS_BY_KEY } from "../../lib/recordAreas";
import { leerTextoRequest } from "../../lib/solicitudes.api";
import { formatFechaHora } from "../../lib/solicitudes";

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
  const location = useLocation();
  const { user } = useAuth();
  const isPrivileged = user?.cargo === "OWNER" || user?.cargo === "ADMIN";
  const closeTo = "/records";

  // Cada uno crea en sus areas (el Owner, en todas).
  const areasUsuario = userAreaKeys(user);
  const permitidos = Object.entries(SERVICIOS).filter(([, s]) => areasUsuario === null || areasUsuario.includes(s.area));
  const [texto, setTexto] = useState("");
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState("");
  const [elegir, setElegir] = useState(false);
  const [repetido, setRepetido] = useState(null); // { borrador, area, duplicados }

  const abrirFormulario = (area, borrador) => {
    navigate(area.newPath, { replace: true, state: { backgroundLocation: location.state?.backgroundLocation, ...area.newState, solicitud: borrador } });
  };

  const leer = async (clave) => {
    const servicio = SERVICIOS[clave];
    setLeyendo(true);
    setError("");
    setElegir(false);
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
        descripcion: d.descripcion,
        mercancia: d.mercancia ?? null,
        avisos: d.avisos ?? [],
      };
      const area = AREAS_BY_KEY[servicio.area];
      if (d.duplicados?.length) setRepetido({ borrador, area, duplicados: d.duplicados });
      else abrirFormulario(area, borrador);
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLeyendo(false);
    }
  };

  const leerTexto = () => {
    const clave = detectarServicio(texto);
    if (clave && permitidos.some(([k]) => k === clave)) leer(clave);
    else setElegir(true);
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
          <p className="mt-1 text-[14px] text-ink-300">Incolla il testo ricevuto: i dati vengono compilati da soli, in ordine. Controlla e completa solo quello che manca.</p>
        </div>

        <GlassCard>
          <h2 className="text-[17px] font-medium text-ink-50">Testo del servizio</h2>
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
                setElegir(false);
                setRepetido(null);
              }}
            />
          </div>
          <Button className="mt-4 w-full" onClick={leerTexto} loading={leyendo} disabled={!texto.trim()}>
            Leggi testo
          </Button>

          {elegir && (
            <div className="mt-4">
              <p className="text-[13px] text-warning-500">Non si capisce il tipo di servizio dal testo: scegline uno.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {permitidos.map(([clave, s]) => (
                  <button key={clave} type="button" onClick={() => leer(clave)} className="rounded-full bg-line/10 px-4 py-2 text-[13px] font-medium text-ink-100 hover:bg-line/20">
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {repetido && (
            <div className="mt-4 rounded-2xl border border-danger-500/40 bg-danger-500/10 px-4 py-3 text-[13px] text-ink-100">
              <span className="block font-semibold text-danger-500">Questo ordine sembra già caricato</span>
              {repetido.duplicados.map((d) => (
                <span key={`${d.tipo}-${d.id}`} className="mt-1 block text-ink-200">
                  {d.tipo === "SERVICIO" ? `Servizio ${d.codigo} (${d.estado}) del ${formatFechaHora(d.fecha)}` : `Richiesta in sospeso di ${d.cliente} del ${formatFechaHora(d.fecha)}`}
                </span>
              ))}
              <button type="button" onClick={() => abrirFormulario(repetido.area, repetido.borrador)} className="mt-2 text-[13px] font-semibold text-accent-400">
                Carica comunque
              </button>
            </div>
          )}
        </GlassCard>
      </div>
    </SlideOverPanel>
  );
};
