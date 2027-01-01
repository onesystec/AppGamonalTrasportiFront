import logoPiazza from "../assets/piazza-logo.png";

// Clientes que ya usan su propia app: en esta solo ven el aviso con el enlace. Se reconocen por el dominio del correo de la cuenta.
const PORTALI = {
  "piazzaspedizioni.com": { nombre: "Piazza Spedizioni", logo: logoPiazza, url: "https://piazzaspedizioni.onesystec.com/" },
};

export const portaleDelCliente = (user) => PORTALI[user?.correoElectronico?.split("@")[1]?.trim().toLowerCase()] ?? null;
