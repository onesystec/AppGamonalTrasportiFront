// Que tipo de servicio es un texto pegado, solo con reglas. Devuelve la clave ("DHL_MILANO", "DHL_ROMA", "AB_SERVICE", "EXTRA_PIAZZA_MILANO",
// "EXTRA_PIAZZA_ROMA") o null si no se puede saber (entonces se pregunta).
export const detectarServicio = (texto) => {
  const t = String(texto ?? "");
  if (/\bAB\s*SERVICE\b|romanengo|shipm\w{0,5}\D{0,6}182\d{6}\b/i.test(t)) return "AB_SERVICE";

  const romaDhl = /(?:^|\n)[\s*]*(?:(?:e\s+)?assegnato\s+(?:a\s+)?)?roma\s+\d{1,2}\b|\bDHL\s+ROMA\b/i.test(t);
  const dhl = () => (romaDhl ? "DHL_ROMA" : "DHL_MILANO");
  // Numeros de DHL (Shipment 16/17..., Order 116...) o las etiquetas de su portal.
  if (/shipm\w{0,5}\D{0,6}1[67]\d{7}\b|order\D{0,6}116\d{7}\b|\bDHL\b|ship to city/i.test(t)) return dhl();

  const extra = /(?:^|\n)[\s*]*roma[\s*]*(?:\n|$)/i.test(t) ? "EXTRA_PIAZZA_ROMA" : "EXTRA_PIAZZA_MILANO";
  // Codigos de Extra Piazza (S20602391, 26WCIMXP0134810).
  if (/\b(?:S\d{7,9}|\d{2}[A-Z]{3,}[A-Z0-9]*\d{4,})\b/.test(t)) return extra;
  // Mensaje interno de la oficina para DHL (las navette no traen Shipment ni Order).
  if (/\b(?:ASAP|SCHEDULAT[OA]|SCHEDULED?)\b|navett|\bshipm\w{0,5}\b/i.test(t)) return dhl();
  if (/\b(?:ritiro|consegna|consegnare)\b/i.test(t)) return extra;
  return null;
};
