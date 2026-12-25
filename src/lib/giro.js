// Hora a la que el chofer tiene que estar en la salida de un giro ("LAINATE 8.30" en su texto, antes de la lista de paradas). No es la ETA,
// que es la hora limite de la ultima parada. null si no es un giro o el texto no la dice (mismo criterio que el lector del servidor).
export const horaSalidaGiro = (record) => {
  if (!/^\d{2}[A-Z]{3,}/.test(record?.codigo ?? "")) return null;
  const lineas = String(record.descripcion ?? "").split("\n").map((l) => l.replace(/[*_]/g, " ").trim());
  const corte = lineas.findIndex((l) => /^\d{9}/.test(l));
  if (corte < 0) return null;
  const cabecera = lineas.slice(0, corte).join("\n");
  const m =
    /\bORE\s*(\d{1,2})(?:\s*[.:]\s*(\d{2}))?(?!\d)/i.exec(cabecera) ?? /^[^\n\d]*\p{L}{3}[^\n\d]*?\s(\d{1,2})[.:](\d{2})[ \t]*$/mu.exec(cabecera);
  return m && Number(m[1]) <= 23 ? `${Number(m[1])}:${m[2] ?? "00"}` : null;
};
