export const normalizarTarga = (v) => String(v ?? "").replace(/\s+/g, "").toUpperCase();

// Lo que propuso la lectura, mas lo que ya se sabe (vehiculo del chofer, ultima area). "dudosos" se pinta en amarillo.
export const formularioInicial = (formulario, lectura, vehiculos, userId) => {
  const campos = formulario.filas.flat();
  const leido = lectura?.valores ?? {};
  const dudosos = new Set(lectura?.dudosos ?? []);
  const form = Object.fromEntries(campos.map((c) => [c.id, String(leido[c.id] ?? "")]));

  if (campos.some((c) => c.targa)) {
    const propio = vehiculos.find((v) => v.conductores?.some((c) => c.id === userId));
    const targas = new Set(vehiculos.map((v) => normalizarTarga(v.targa)));
    form.targa = normalizarTarga(form.targa);
    if (!form.targa && propio) form.targa = normalizarTarga(propio.targa);
    if (form.targa && targas.size && !targas.has(form.targa)) dudosos.add("targa");
    else if (form.targa) dudosos.delete("targa");
  }
  for (const c of campos) {
    if (c.decimal) form[c.id] = form[c.id].replace(".", ",");
    if (c.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(form[c.id])) form[c.id] = "";
    if (c.type === "time" && !/^\d{2}:\d{2}$/.test(form[c.id])) form[c.id] = "";
  }
  formulario.completar?.(form);
  // Vacio y obligatorio: amarillo. Vacio y opcional: no hace falta mirarlo.
  for (const c of campos) {
    if (form[c.id]) continue;
    if (c.opcional) dudosos.delete(c.id);
    else dudosos.add(c.id);
  }
  return { form, dudosos };
};
