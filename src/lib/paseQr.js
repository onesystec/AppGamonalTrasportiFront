// Lo que lleva el QR: solo el codigo de un uso. El paquete vive en el servidor.
const PREFIJO = "ONEDRIVER-PASE:";

export const textoDelQr = (codigo) => `${PREFIJO}${codigo}`;
export const codigoDelQr = (texto) => {
  const found = String(texto ?? "").match(new RegExp(`^${PREFIJO}(\\d{6})$`));
  return found ? found[1] : null;
};
