import { BackLink } from "../../components/ui/BackLink";
import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { ClientAutocomplete } from "../../components/ui/ClientAutocomplete";
import { GlassCard } from "../../components/ui/GlassCard";
import { PageLoader } from "../../components/ui/PageLoader";
import { SearchableSelect } from "../../components/ui/SearchableSelect";
import { TextField } from "../../components/ui/TextField";
import { Textarea } from "../../components/ui/Textarea";
import { SlideOverPanel } from "../../components/ui/SlideOverPanel";
import { PanelServicio } from "../../components/records/PanelServicio";
import { TextoOrigen } from "../../components/records/TextoOrigen";
import { MERCANCIA_VACIA, MercanciaFields } from "../../components/records/MercanciaFields";
import { FechasAviso } from "../../components/records/FechasAviso";
import { combineStopAddress, StopListEditor } from "../../components/records/StopListEditor";
import { buildSalidaPayload, EMPTY_SALIDA } from "../../components/records/SalidaField";
import { confirmarLecturaRequest } from "../../lib/lecturaFoto";
import { useAuth } from "../../context/AuthContext";
import { useDataRefresh } from "../../context/DataRefreshContext";
import { parseApiError } from "../../lib/api";
import { listClientsRequest } from "../../lib/clients.api";
import { EXTRAS_PIAZZA_ZONA_OPTIONS, destinoSugerencias, salidaPorDefectoLabel } from "../../lib/constants";
import { createRecordRequest } from "../../lib/records.api";
import { SolicitudBanner } from "../../components/solicitudes/SolicitudBanner";
import { findClientByName, notifySolicitudesChanged, solicitudToFormDefaults } from "../../lib/solicitudes";
import { listUsersRequest } from "../../lib/users.api";

const INITIAL_FORM = {
  ...MERCANCIA_VACIA,
  codigo: "",
  clientId: "",
  driverId: "",
  // Default Milano (no vacio): asi un servicio nuevo no cae en "sin zona" a menos que
  // se elija Roma a proposito - eso fue justamente lo que dejo el switch Milano/Roma
  // de Registros sin poder confiar en el filtro (ver backfill-zona-milano.js).
  extrasPiazzaZona: "MILANO",
  stops: [{ direccion: "", cap: "", lat: null, lng: null }],
  // Punto de salida: en blanco al empezar (si queda vacio se usa el deposito).
  salida: EMPTY_SALIDA,
  pasaPorBrennero: false,
  pasaPorFrejus: false,
  descripcion: "",
  eta: "",
  fechaRetiro: "",
  retiroPaqueteAt: "",
  estado: "IN_SOSPESO",
  kilometros: "",
  precioKm: "",
  pagoRecibido: "",
  costoCombustible: "",
  peajes: "",
  vignetta: "",
  costoHotel: "",
  costoTraforoFrejusBrennero: "",
  areaC: "",
  costoEspera: "",
  costoOtros: "",
};

export const NewRecordPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { refresh: refreshRecords } = useDataRefresh("records");
  const { user } = useAuth();
  const isPrivileged = user?.cargo === "OWNER" || user?.cargo === "ADMIN";
  // Mismo criterio que NewDhlAbServiceRecordPage.jsx: la zona activa en Registros al
  // abrir "Nuevo servicio" pisa el default Milano.
  // Si se abre desde una solicitud de un cliente (Piazza), parte con lo que pidio; al crear el servicio la solicitud queda aceptada.
  const solicitud = location.state?.solicitud ?? null;
  const [form, setForm] = useState(() => {
    const base = { ...INITIAL_FORM, extrasPiazzaZona: location.state?.zona ?? INITIAL_FORM.extrasPiazzaZona };
    if (!solicitud) return base;
    const d = solicitudToFormDefaults(solicitud);
    // Destino o salida que es uno de los atajos (p. ej. "Malpensa Cargo City"): con su ubicacion exacta.
    const atajos = destinoSugerencias("EXTRA_PIAZZA", base.extrasPiazzaZona);
    const paradas = (solicitud.paradas?.length ? solicitud.paradas : [solicitud.destinazione]).map((direccion) => {
      const atajo = atajos.find((s) => s.label === direccion);
      return { direccion, cap: "", lat: atajo?.lat ?? null, lng: atajo?.lng ?? null };
    });
    const atajoSalida = atajos.find((s) => s.label === solicitud.ritiro);
    return {
      ...base,
      eta: d.eta,
      kilometros: d.kilometros,
      pagoRecibido: d.pagoRecibido,
      costoEspera: d.costoEspera,
      descripcion: d.descripcion,
      mercePesoKg: d.mercePesoKg,
      merceDimensiones: d.merceDimensiones,
      merceBultos: d.merceBultos,
      stops: paradas,
      // Lo leido de un texto pegado: el codigo del mensaje y, como punto de salida, el lugar de retiro.
      codigo: solicitud.codigo ?? base.codigo,
      salida: solicitud.borrador && solicitud.ritiro ? { ...EMPTY_SALIDA, direccion: solicitud.ritiro, lat: atajoSalida?.lat ?? null, lng: atajoSalida?.lng ?? null } : base.salida,
    };
  });
  const [drivers, setDrivers] = useState(null);
  const [clients, setClients] = useState(null);
  const [loadError, setLoadError] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    Promise.all([listUsersRequest(), listClientsRequest()])
      .then(([users, clientsData]) => {
        setDrivers(users.filter((u) => u.estado === "ACTIVO"));
        setClients(clientsData);
        const match = solicitud ? findClientByName(clientsData, solicitud.cliente) : null;
        if (match) setForm((prev) => (prev.clientId ? prev : { ...prev, clientId: match.id }));
      })
      .catch((err) => setLoadError(parseApiError(err).message));
  }, []);

  const handleChange = (field) => (e) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    setFieldErrors({});

    const trimmedStops = form.stops.map(combineStopAddress).filter(Boolean);

    // Esta pantalla solo se usa hoy para la seccion "Extras Piazza" (DHL/AB Service
    // todavia no tiene su propia alta), asi que el spedizzione queda fijo aca.
    const { salida, ...formWithoutSalida } = form;
    const salidaPayload = buildSalidaPayload(salida);
    const payload = Object.fromEntries(
      Object.entries({ ...formWithoutSalida, ...(salidaPayload ? { salida: salidaPayload } : {}), stops: trimmedStops, spedizzione: "EXTRA_PIAZZA", ...(solicitud ? { solicitudId: solicitud.id } : {}) }).filter(
        ([key, value]) => key === "stops" || key === "pasaPorBrennero" || key === "pasaPorFrejus" || value !== ""
      )
    );

    try {
      const record = await createRecordRequest(payload);
      refreshRecords();
      // Lo que la oficina dio por bueno al guardar un texto leido: con eso se leen mejor los siguientes. No frena ni puede fallar el alta.
      if (solicitud?.lecturaId) {
        const [dia = null, hora = null] = form.eta ? form.eta.split("T") : [];
        confirmarLecturaRequest(solicitud.lecturaId, {
          recordId: record.id,
          codigo: form.codigo,
          ritiro: salidaPayload?.direccion ?? null,
          consegna: form.stops.map((s) => s.direccion.trim()).filter(Boolean).at(-1) ?? null,
          dia,
          hora,
          bultos: form.merceBultos,
          pesoKg: form.mercePesoKg,
          dimensiones: form.merceDimensiones,
        }).catch(() => {});
      }
      if (solicitud) notifySolicitudesChanged();
      // Se preserva backgroundLocation (si esta pantalla se abrio como overlay sobre
      // una lista, ver App.jsx) para que el detalle del registro recien creado
      // tambien se muestre como overlay, en vez de que la lista de fondo se
      // desmonte en esta transicion.
      navigate(`/records/${record.id}`, {
        replace: true,
        state: { backgroundLocation: location.state?.backgroundLocation },
      });
    } catch (err) {
      const parsed = parseApiError(err);
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors || {});
    } finally {
      setSubmitting(false);
    }
  };

  if (!isPrivileged) return <Navigate to="/records/extras-piazza" replace />;

  if (loadError) {
    return (
      <SlideOverPanel closeTo="/records/extras-piazza">
        <Alert>{loadError}</Alert>
      </SlideOverPanel>
    );
  }

  const loaded = drivers && clients;

  if (!loaded) {
    return (
      <SlideOverPanel closeTo="/records/extras-piazza">
        <PageLoader />
      </SlideOverPanel>
    );
  }

  const driverOptions = drivers.map((d) => ({ value: d.id, label: `${d.nombre} ${d.apellido}` }));

  return (
    <PanelServicio closeTo="/records/extras-piazza" izquierda={solicitud?.borrador ? <TextoOrigen texto={form.descripcion} /> : null}>
    <div className="flex flex-col gap-6">
      <div>
        <BackLink
          to="/records/extras-piazza"
          className="text-[13px] font-medium text-accent-400 hover:text-accent-300"
        >
          &larr; Mis registros
        </BackLink>
      </div>

      <div>
        <h1 className="text-[24px] font-semibold text-ink-50">Nuevo servicio</h1>
        <p className="mt-1 text-[14px] text-ink-300">Nada es obligatorio: lo que falte se avisa en Registros.</p>
      </div>

      {solicitud && <SolicitudBanner solicitud={solicitud} clienteEncontrado={Boolean(form.clientId)} />}

      <form onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate>
        <GlassCard>
          <h2 className="text-[17px] font-medium text-ink-50">Datos del servicio</h2>

          <Alert>{formError}</Alert>

          <div className="mt-5">
            <MercanciaFields form={form} onChange={setField} />
            <Textarea
              id="descripcion"
              label="Descripcion"
              placeholder="Detalle del servicio a realizar..."
              value={form.descripcion}
              onChange={handleChange("descripcion")}
              error={fieldErrors.descripcion?.[0]}
            />
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <TextField
              id="codigo"
              label="Codigo"
              placeholder="Ej: GT-0001"
              value={form.codigo}
              onChange={handleChange("codigo")}
              error={fieldErrors.codigo?.[0]}
            />

            <ClientAutocomplete
              id="clientId"
              label="Cliente"
              clients={clients}
              value={form.clientId}
              onChange={(clientId) => setField("clientId", clientId)}
              onClientCreated={(client) => setClients((prev) => [...prev, client])}
              error={fieldErrors.clientId?.[0]}
            />

            <SearchableSelect
              id="driverId"
              label="Chofer"
              placeholder="Escribe para buscar un chofer"
              options={driverOptions}
              value={form.driverId}
              onChange={(v) => setField("driverId", v)}
              error={fieldErrors.driverId?.[0]}
            />

            <SearchableSelect
              id="extrasPiazzaZona"
              label="Zona"
              placeholder="Escribe para buscar una zona"
              options={EXTRAS_PIAZZA_ZONA_OPTIONS}
              value={form.extrasPiazzaZona}
              onChange={(v) => setField("extrasPiazzaZona", v)}
              error={fieldErrors.extrasPiazzaZona?.[0]}
            />

            <TextField
              id="eta"
              label="ETA"
              type="datetime-local"
              value={form.eta}
              onChange={handleChange("eta")}
              error={fieldErrors.eta?.[0]}
            />

            <FechasAviso fechas={form} />
          </div>

          <div className="mt-5">
            <StopListEditor
              stops={form.stops}
              onChange={(stops) => setField("stops", stops)}
              salida={form.salida}
              onSalidaChange={(salida) => setField("salida", salida)}
              pasaPorBrennero={form.pasaPorBrennero}
              onPasaPorBrenneroChange={(value) => setField("pasaPorBrennero", value)}
              pasaPorFrejus={form.pasaPorFrejus}
              onPasaPorFrejusChange={(value) => setField("pasaPorFrejus", value)}
              salidaError={fieldErrors.salida?.[0]}
              sugerencias={destinoSugerencias("EXTRA_PIAZZA", form.extrasPiazzaZona)}
              salidaPorDefecto={salidaPorDefectoLabel("EXTRA_PIAZZA", form.extrasPiazzaZona)}
              error={fieldErrors.stops?.[0]}
              disabled={submitting}
            />
          </div>
        </GlassCard>

        <GlassCard>
          <h2 className="text-[17px] font-medium text-ink-50">Kilometros</h2>
          <p className="mt-1 text-[13px] text-ink-300">
            Nada es obligatorio: lo que falte se avisa en Registros y puedes completarlo despues. El chofer despues carga los kilometros reales para comparar.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3">
            <TextField
              id="kilometros"
              label="Kilometros planificados (opcional)"
              type="number"
              step="0.1"
              min="0.1"
              value={form.kilometros}
              onChange={handleChange("kilometros")}
              error={fieldErrors.kilometros?.[0]}
            />
          </div>
        </GlassCard>

        <Button type="submit" loading={submitting} className="sm:w-auto sm:px-8">
          Crear servicio
        </Button>
      </form>
    </div>
    </PanelServicio>
  );
};
