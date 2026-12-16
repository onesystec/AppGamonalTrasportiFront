export const normalizarTarga = (v) => String(v ?? "").replace(/\s+/g, "").toUpperCase();

// Lo que propuso la lectura, mas lo que ya se sabe (vehiculo que confirmo el chofer, ultima gasolinera). "dudosos" se pinta en amarillo.
export const formularioInicial = (formulario, lectura, vehiculos, targaActual) => {
  const campos = formulario.filas.flat();
  const leido = lectura?.valores ?? {};
  const dudosos = new Set(lectura?.dudosos ?? []);
  const form = Object.fromEntries(campos.map((c) => [c.id, String(leido[c.id] ?? "")]));

  const campoTarga = campos.find((c) => c.targa);
  if (campoTarga) {
    const targas = new Set(vehiculos.map((v) => normalizarTarga(v.targa)));
    const actual = normalizarTarga(targaActual);
    // En carburante manda el vehiculo del chofer; en el peaje, la targa impresa en el aviso.
    form.targa = (campoTarga.delChofer && actual) || normalizarTarga(form.targa) || actual;
    if (form.targa === actual && actual) dudosos.delete("targa");
    else if (form.targa && targas.size && !targas.has(form.targa)) dudosos.add("targa");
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
