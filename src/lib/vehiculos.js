// Categorias de consumo del vehiculo (espejo de config/faltantes.js del backend).
export const CATEGORIA_VEHICULO_OPTIONS = [
  { value: "AUTO_FURGONCINO", label: "Auto - Furgoncino (6,5-7 L/100 km)" },
  { value: "H1_L1", label: "H1 - L1 (8-8,5 L/100 km)" },
  { value: "H2_L2", label: "H2 - L2 (9-10,5 L/100 km)" },
  { value: "CASONATO", label: "Casonato (11-14 L/100 km)" },
];

export const CATEGORIA_VEHICULO_LABELS = {
  AUTO_FURGONCINO: "Auto - Furgoncino",
  H1_L1: "H1 - L1",
  H2_L2: "H2 - L2",
  CASONATO: "Casonato",
};

// Combustible que usa el vehiculo (espejo de TipoCombustible del backend): con su precio por litro se estima el gasto de combustible del Resumen.
export const COMBUSTIBLE_VEHICULO_OPTIONS = [
  { value: "BENZINA", label: "Benzina" },
  { value: "DIESEL", label: "Diesel" },
];

export const COMBUSTIBLE_VEHICULO_LABELS = {
  BENZINA: "Benzina",
  DIESEL: "Diesel",
};

export const LITROS_MINIMOS_COMBUSTIBLE = 10;
