import { BackLink } from "../../components/ui/BackLink";
import { useCallback, useEffect, useState } from "react";
import { CATEGORIA_VEHICULO_LABELS, CATEGORIA_VEHICULO_OPTIONS, COMBUSTIBLE_VEHICULO_LABELS, COMBUSTIBLE_VEHICULO_OPTIONS } from "../../lib/vehiculos";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import { GlassCard } from "../../components/ui/GlassCard";
import { PageLoader } from "../../components/ui/PageLoader";
import { SearchableSelect } from "../../components/ui/SearchableSelect";
import { SlideOverPanel } from "../../components/ui/SlideOverPanel";
import { StatCard } from "../../components/ui/StatCard";
import { Switch } from "../../components/ui/Switch";
import { TextField } from "../../components/ui/TextField";
import { VehicleStatusBadge } from "../../components/ui/VehicleStatusBadge";
import { VehicleSpeedingSection } from "../../components/vehicles/VehicleSpeedingSection";
import { useAuth } from "../../context/AuthContext";
import { useDataRefresh } from "../../context/DataRefreshContext";
import { parseApiError } from "../../lib/api";
import { EMPRESA_VEHICULO_OPTIONS, GRUPO_OPTIONS, VEHICLE_AREA_OPTIONS, VEHICLE_STATUS_OPTIONS } from "../../lib/constants";
import { formatDate, toDateInputValue } from "../../lib/format";
import {
  deleteVehicleRequest,
  getVehicleRequest,
  updateVehicleRequest,
} from "../../lib/vehicles.api";

const areaLabel = (value) => VEHICLE_AREA_OPTIONS.find((opt) => opt.value === value)?.label ?? value;
const grupoLabel = (value) => GRUPO_OPTIONS.find((opt) => opt.value === value)?.label ?? value;

const toFormState = (vehicle) => ({
  targa: vehicle.targa ?? "",
  modelo: vehicle.modelo ?? "",
  area: vehicle.area ?? "",
  grupo: vehicle.grupo ?? "",
  estado: vehicle.estado ?? "",
  empresa: vehicle.empresa ?? "GAMONAL",
  categoria: vehicle.categoria ?? "",
  combustible: vehicle.combustible ?? "",
  poliza: toDateInputValue(vehicle.poliza),
  rTecnica: toDateInputValue(vehicle.rTecnica),
  autorizadoAreaC: vehicle.autorizadoAreaC ?? false,
  mostrarEnMapa: vehicle.mostrarEnMapa ?? true,
});

// Muestra el valor si esta cargado, o un placeholder atenuado si falta completarlo.
const VehicleStat = ({ label, value, tone }) => {
  const isEmpty = value === null || value === undefined || value === "";
  return (
    <StatCard
      label={label}
      value={isEmpty ? "Sin completar" : value}
      tone={isEmpty ? undefined : tone}
      className={isEmpty ? "opacity-40" : undefined}
    />
  );
};

const TrashIcon = (props) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M4 7h16" />
    <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    <path d="M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13" />
    <path d="M10 11v6M14 11v6" />
  </svg>
);

const TruckIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M2 6.5h10.5v9H2v-9zm10.5 3H17l3.5 3v3h-8v-6zM6 18.5a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5zm11 0a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5z"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// Fila de un documento del vehiculo: atenuada si falta, con selector de archivo y su propia
// fecha de vencimiento (poliza para Assicurazione, revision tecnica para Libreto).
const VehicleDocumentField = ({
  label,
  url,
  editing,
  fileName,
  onFileChange,
  dateLabel,
  dateValue,
  onDateChange,
  dateDisabled = false,
  fileDisabled = false,
}) => {
  const hasDoc = Boolean(url) || Boolean(fileName);
  return (
    <div className={`glass-surface-sm rounded-xl px-4 py-3 ${hasDoc ? "" : "opacity-40"}`}>
      <span className="block text-[12px] uppercase tracking-wide text-ink-400">{label}</span>
      {!editing ? (
        url ? (
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="text-[14px] text-accent-400 hover:text-accent-300"
          >
            Ver documento
          </a>
        ) : (
          <span className="text-[14px] text-ink-50">Sin subir</span>
        )
      ) : (
        fileDisabled ? (
          <span className="mt-1 block rounded-lg glass-input px-3 py-2 text-[13px] text-ink-300 opacity-70" title="Se sube en GMNL Logistic">
            {url ? "Viene de GMNL Logistic" : "Se sube en GMNL Logistic"}
          </span>
        ) : (
          <label className="mt-1 flex cursor-pointer items-center justify-between gap-2 rounded-lg glass-input px-3 py-2 text-[13px] text-ink-50 hover:bg-line/10">
            <span className="truncate">
              {fileName ?? (url ? "Reemplazar archivo" : "Subir archivo")}
            </span>
            <input type="file" accept="application/pdf" className="hidden" onChange={onFileChange} />
          </label>
        )
      )}

      <div className="mt-2 border-t border-line/10 pt-2">
        {editing ? (
          <label className="flex items-center gap-2">
            <span className="shrink-0 text-[11px] uppercase tracking-wide text-ink-400">
              {dateLabel}
            </span>
            <input
              type="date"
              value={dateValue}
              onChange={onDateChange}
              disabled={dateDisabled}
              title={dateDisabled ? "Se edita en GMNL Logistic" : undefined}
              className="glass-input w-full rounded-lg px-2 py-1 text-[13px] text-ink-50 disabled:opacity-60"
            />
          </label>
        ) : (
          <span
            className={`block text-[12px] ${dateValue ? "text-ink-300" : "text-ink-400 opacity-60"}`}
          >
            {dateLabel}: {dateValue ? formatDate(dateValue) : "Sin completar"}
          </span>
        )}
      </div>
    </div>
  );
};

// Ficha del vehiculo que llega de GMNL Logistic (solo lectura) y el chofer habitual estimado con la cronologia vehicular.
const FichaGmnl = ({ vehicle }) => {
  const habitual = vehicle.choferHabitual;
  const datos = [
    ["Marca", vehicle.marca],
    ["Tipo", vehicle.tipo],
    ["Año", vehicle.anio],
    ["VIN / telaio", vehicle.vin],
    ["Codigo interno", vehicle.codigo],
    ["Fecha de compra", vehicle.fechaCompra ? formatDate(vehicle.fechaCompra) : null],
    ["Titular", vehicle.titular],
    ["Compañia del seguro", vehicle.companiaSeguro],
    ["Estado de la cobertura", vehicle.estadoCobertura],
    ["Nota del estado", vehicle.estadoNota],
    ["Km actual (GMNL)", vehicle.kmActual != null ? `${Math.round(vehicle.kmActual).toLocaleString("es-AR")} km` : null],
  ].filter(([, valor]) => valor !== null && valor !== undefined && valor !== "");
  return (
    <div className="mt-6 border-t border-line/10 pt-6">
      <h3 className="mb-4 text-[13px] font-medium uppercase tracking-wide text-ink-400">Datos de GMNL Logistic</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {datos.map(([label, value]) => (
          <VehicleStat key={label} label={label} value={String(value)} />
        ))}
        <VehicleStat
          label="Chofer habitual (estimado)"
          value={habitual ? `${habitual.nombre} · ${habitual.dias} ${habitual.dias === 1 ? "dia" : "dias"} de uso en los ultimos ${habitual.ventanaDias} dias` : null}
        />
      </div>
      {vehicle.notas && <p className="mt-3 whitespace-pre-line text-[13px] text-ink-300">{vehicle.notas}</p>}
    </div>
  );
};

export const VehicleDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isPrivileged = user?.cargo === "OWNER" || user?.cargo === "ADMIN" || user?.cargo === "RRHH";
  const { refresh: refreshVehicles } = useDataRefresh("vehicles");

  const [vehicle, setVehicle] = useState(null);
  const [form, setForm] = useState(null);
  const [files, setFiles] = useState({});
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const load = useCallback(() => {
    if (!isPrivileged) return;
    setLoadError("");
    getVehicleRequest(id)
      .then((data) => {
        setVehicle(data);
        setForm(toFormState(data));
      })
      .catch((err) => setLoadError(parseApiError(err).message));
  }, [id, isPrivileged]);

  useEffect(() => {
    load();
  }, [load]);

  if (!isPrivileged) return <Navigate to="/" replace />;

  const handleChange = (field) => (e) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleFileChange = (field) => (e) =>
    setFiles((prev) => ({ ...prev, [field]: e.target.files?.[0] ?? null }));

  const startEditing = () => {
    setSaveSuccess(false);
    setSaveError("");
    setFieldErrors({});
    setFiles({});
    setForm(toFormState(vehicle));
    setEditing(true);
  };

  const cancelEditing = () => {
    setForm(toFormState(vehicle));
    setFiles({});
    setEditing(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveError("");
    setFieldErrors({});
    setSaveSuccess(false);

    const formData = new FormData();
    Object.entries(form).forEach(([key, value]) => {
      if (value !== "") formData.append(key, value);
    });
    Object.entries(files).forEach(([key, file]) => {
      if (file) formData.append(key, file);
    });

    try {
      const updated = await updateVehicleRequest(id, formData);
      setVehicle(updated);
      setForm(toFormState(updated));
      setFiles({});
      setEditing(false);
      setSaveSuccess(true);
      refreshVehicles();
    } catch (err) {
      const parsed = parseApiError(err);
      setSaveError(parsed.message);
      setFieldErrors(parsed.fieldErrors || {});
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteVehicleRequest(id);
      refreshVehicles();
      navigate("/vehiculos", { replace: true });
    } catch (err) {
      setDeleteError(parseApiError(err).message);
      setDeleting(false);
    }
  };

  if (loadError) {
    return (
      <SlideOverPanel closeTo="/vehiculos">
        <Alert>{loadError}</Alert>
      </SlideOverPanel>
    );
  }

  if (!vehicle || !form) {
    return (
      <SlideOverPanel closeTo="/vehiculos">
        <PageLoader />
      </SlideOverPanel>
    );
  }

  return (
    <SlideOverPanel closeTo="/vehiculos">
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <BackLink to="/vehiculos" className="text-[13px] font-medium text-accent-400 hover:text-accent-300">
          &larr; Vehiculos
        </BackLink>
        {!editing && (
          <div className="flex items-center gap-2">
            {user?.cargo !== "RRHH" && !vehicle.gestionadoEnGmnl && (
              <button
                type="button"
                aria-label="Eliminar vehiculo"
                title="Eliminar vehiculo"
                onClick={() => {
                  setDeleteError("");
                  setShowDeleteConfirm(true);
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full glass-surface-sm text-ink-300 transition-colors hover:bg-danger-500/15 hover:text-danger-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-danger-500/20"
              >
                <TrashIcon className="h-[17px] w-[17px]" />
              </button>
            )}
            <Button variant="ghost" className="sm:w-auto sm:px-8" onClick={startEditing}>
              Editar vehiculo
            </Button>
          </div>
        )}
      </div>

      {saveSuccess && <Alert variant="success">Cambios guardados correctamente.</Alert>}

      <GlassCard>
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          {vehicle.imagenUrl ? (
            <img
              src={vehicle.imagenUrl}
              alt={vehicle.targa}
              className="h-20 w-20 shrink-0 rounded-2xl object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-accent-500/20 text-accent-300 opacity-40">
              <TruckIcon className="h-8 w-8" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] font-semibold text-ink-50">{vehicle.targa}</h1>
            <p className="text-[14px] text-ink-300">{vehicle.modelo}</p>
            {!editing && !vehicle.imagenUrl && (
              <p className="mt-0.5 text-[12px] text-ink-400">Sin foto</p>
            )}
          </div>
          {!editing && <VehicleStatusBadge status={vehicle.estado} />}
        </div>

        {editing && vehicle.gestionadoEnGmnl && (
          <p className="mt-4 text-center text-[12px] text-ink-400 sm:text-left">La foto se cambia en GMNL Logistic y llega aqui sola.</p>
        )}
        {editing && !vehicle.gestionadoEnGmnl && (
          <div className="mt-4 flex flex-col items-center gap-2 sm:items-start">
            <label className="flex w-fit cursor-pointer items-center gap-2 rounded-full glass-input px-4 py-2 text-[13px] font-medium text-ink-50 hover:bg-line/10">
              <span className="truncate">
                {files.imagen?.name ?? (vehicle.imagenUrl ? "Reemplazar foto" : "Subir foto del vehiculo")}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleFileChange("imagen")}
              />
            </label>
          </div>
        )}

        {!editing ? (
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <VehicleStat label="Area" value={areaLabel(vehicle.area)} />
            <VehicleStat label="Grupo" value={vehicle.grupo ? grupoLabel(vehicle.grupo) : null} />
            <VehicleStat label="Empresa" value={vehicle.empresa === "PIAZZA" ? "Piazza" : "Gamonal"} />
            <VehicleStat label="Categoria de consumo" value={vehicle.categoria ? CATEGORIA_VEHICULO_LABELS[vehicle.categoria] : null} />
            <VehicleStat label="Combustible" value={vehicle.combustible ? COMBUSTIBLE_VEHICULO_LABELS[vehicle.combustible] : null} />
            <VehicleStat
              label="Area C (ZTL Milano)"
              value={vehicle.autorizadoAreaC ? "Autorizado" : "No autorizado"}
              tone={vehicle.autorizadoAreaC ? "green" : "amber"}
            />
            <VehicleStat
              label="Mapa"
              value={vehicle.mostrarEnMapa === false ? "Oculto en el mapa" : "Visible en el mapa"}
              tone={vehicle.mostrarEnMapa === false ? "amber" : "green"}
            />
          </div>
        ) : (
          <form className="mt-8 flex flex-col gap-5" onSubmit={handleSave}>
            <Alert>{saveError}</Alert>
            {vehicle.gestionadoEnGmnl && (
              <Alert variant="warning">
                Este vehículo se gestiona en GMNL Logistic: la targa, el modelo, el estado, la empresa, el combustible, la categoría de consumo,
                los vencimientos, la foto, los documentos (Libretto, Seguro, Bollo...), los km y los datos de la ficha se cambian allí y llegan
                aquí solos. Aquí solo se editan el área, el grupo, el Área C y el Mapa.
              </Alert>
            )}

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <TextField
                id="targa"
                label="Targa"
                value={form.targa}
                onChange={handleChange("targa")}
                error={fieldErrors.targa?.[0]}
                disabled={vehicle.gestionadoEnGmnl}
                required
              />
              <TextField
                id="modelo"
                label="Modelo"
                value={form.modelo}
                onChange={handleChange("modelo")}
                error={fieldErrors.modelo?.[0]}
                disabled={vehicle.gestionadoEnGmnl}
                required
              />
              <SearchableSelect
                id="area"
                label="Area"
                placeholder="Escribe para buscar un area"
                options={VEHICLE_AREA_OPTIONS}
                value={form.area}
                onChange={(v) => setField("area", v)}
                error={fieldErrors.area?.[0]}
              />
              <SearchableSelect
                id="grupo"
                label="Grupo"
                placeholder="Escribe para buscar un grupo"
                options={GRUPO_OPTIONS}
                value={form.grupo}
                onChange={(v) => setField("grupo", v)}
                error={fieldErrors.grupo?.[0]}
              />
              {vehicle.gestionadoEnGmnl ? (
                <TextField id="estado" label="Estado" value={VEHICLE_STATUS_OPTIONS.find((o) => o.value === form.estado)?.label ?? form.estado ?? ""} disabled readOnly />
              ) : (
                <SearchableSelect
                  id="estado"
                  label="Estado"
                  placeholder="Escribe para buscar un estado"
                  options={VEHICLE_STATUS_OPTIONS}
                  value={form.estado}
                  onChange={(v) => setField("estado", v)}
                  error={fieldErrors.estado?.[0]}
                />
              )}
              {vehicle.gestionadoEnGmnl ? (
                <TextField id="empresa" label="Empresa" value={EMPRESA_VEHICULO_OPTIONS.find((o) => o.value === form.empresa)?.label ?? form.empresa ?? ""} disabled readOnly />
              ) : (
                <SearchableSelect
                  id="empresa"
                  label="Empresa"
                  placeholder="De quién es el vehículo"
                  options={EMPRESA_VEHICULO_OPTIONS}
                  value={form.empresa}
                  onChange={(v) => setField("empresa", v)}
                  error={fieldErrors.empresa?.[0]}
                />
              )}
              {vehicle.gestionadoEnGmnl ? (
                <TextField
                  id="categoria"
                  label="Categoria de consumo (se elige en GMNL Logistic)"
                  value={CATEGORIA_VEHICULO_OPTIONS.find((o) => o.value === form.categoria)?.label ?? "Sin indicar en GMNL"}
                  disabled
                  readOnly
                />
              ) : (
                <SearchableSelect
                  id="categoria"
                  label="Categoria de consumo (para estimar carburante)"
                  placeholder="Elige la categoria del vehiculo"
                  options={CATEGORIA_VEHICULO_OPTIONS}
                  value={form.categoria}
                  onChange={(v) => setField("categoria", v)}
                  error={fieldErrors.categoria?.[0]}
                />
              )}
              {vehicle.gestionadoEnGmnl ? (
                <TextField
                  id="combustible"
                  label="Combustible (se elige en GMNL Logistic)"
                  value={COMBUSTIBLE_VEHICULO_OPTIONS.find((o) => o.value === form.combustible)?.label ?? "Sin indicar en GMNL"}
                  disabled
                  readOnly
                />
              ) : (
                <SearchableSelect
                  id="combustible"
                  label="Combustible (benzina o diesel)"
                  placeholder="Elige el combustible que usa"
                  options={COMBUSTIBLE_VEHICULO_OPTIONS}
                  value={form.combustible}
                  onChange={(v) => setField("combustible", v)}
                  error={fieldErrors.combustible?.[0]}
                />
              )}
            </div>

            <label className="flex w-fit cursor-pointer items-center gap-2 text-[13px] text-ink-200">
              <input
                type="checkbox"
                checked={form.autorizadoAreaC}
                onChange={(e) => setField("autorizadoAreaC", e.target.checked)}
                className="h-3.5 w-3.5 accent-accent-500"
              />
              Autorizado para circular en Area C (permiso ZTL de Milano)
            </label>

            <Switch
              id="mostrarEnMapa"
              label="Mostrar en el mapa"
              description="Si está apagado, este vehículo no aparece en el Mapa (los avisos de Área C y de velocidad siguen funcionando)."
              checked={form.mostrarEnMapa}
              onChange={(value) => setField("mostrarEnMapa", value)}
            />

            <div className="border-t border-line/10 pt-5">
              <h3 className="mb-4 text-[13px] font-medium uppercase tracking-wide text-ink-400">
                Documentos
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <VehicleDocumentField
                  label="Libreto"
                  url={vehicle.libretoUrl}
                  editing
                  fileName={files.libreto?.name}
                  onFileChange={handleFileChange("libreto")}
                  dateLabel="Vence revision tecnica"
                  dateValue={form.rTecnica}
                  onDateChange={handleChange("rTecnica")}
                  dateDisabled={vehicle.gestionadoEnGmnl}
                  fileDisabled={vehicle.gestionadoEnGmnl}
                />
                <VehicleDocumentField
                  label="Assicurazione"
                  url={vehicle.assicurazioneUrl}
                  editing
                  fileName={files.assicurazione?.name}
                  onFileChange={handleFileChange("assicurazione")}
                  dateLabel="Vence poliza"
                  dateValue={form.poliza}
                  onDateChange={handleChange("poliza")}
                  dateDisabled={vehicle.gestionadoEnGmnl}
                  fileDisabled={vehicle.gestionadoEnGmnl}
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button type="submit" loading={saving} className="sm:w-auto sm:px-8">
                Guardar cambios
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="sm:w-auto sm:px-8"
                disabled={saving}
                onClick={cancelEditing}
              >
                Cancelar
              </Button>
            </div>
          </form>
        )}

        {!editing && (
          <div className="mt-6 border-t border-line/10 pt-6">
            <h3 className="mb-3 text-[13px] font-medium uppercase tracking-wide text-ink-400">
              Documentos
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <VehicleDocumentField
                label="Libreto"
                url={vehicle.libretoUrl}
                editing={false}
                dateLabel="Vence revision tecnica"
                dateValue={vehicle.rTecnica}
              />
              <VehicleDocumentField
                label="Assicurazione"
                url={vehicle.assicurazioneUrl}
                editing={false}
                dateLabel="Vence poliza"
                dateValue={vehicle.poliza}
              />
              {vehicle.gestionadoEnGmnl && (
                <>
                  <VehicleDocumentField label="Bollo" url={vehicle.bolloUrl} editing={false} dateLabel="Vence bollo" dateValue={vehicle.bolloVence} />
                  <VehicleDocumentField label="Otro documento" url={vehicle.otroDocUrl} editing={false} dateLabel="Vence" dateValue={vehicle.otroDocVence} />
                </>
              )}
            </div>
          </div>
        )}

        {!editing && vehicle.gestionadoEnGmnl && <FichaGmnl vehicle={vehicle} />}

        {!editing && (user?.cargo === "OWNER" || user?.cargo === "ADMIN") && <VehicleSpeedingSection vehicleId={vehicle.id} />}
      </GlassCard>
    </div>

    <ConfirmModal
      open={showDeleteConfirm}
      title="Eliminar vehiculo"
      description={`Esta accion no se puede deshacer. Se va a eliminar el vehiculo ${vehicle.targa} - ${vehicle.modelo}.`}
      confirmLabel="Eliminar"
      error={deleteError}
      loading={deleting}
      onConfirm={handleDelete}
      onCancel={() => setShowDeleteConfirm(false)}
    />
    </SlideOverPanel>
  );
};
