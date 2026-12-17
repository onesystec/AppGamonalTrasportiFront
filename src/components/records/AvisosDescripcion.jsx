// Debajo de la descripcion del servicio: avisos de la deteccion automatica (un Shipment u Order con forma rara). AORTIC no tiene
// campo: el servicio queda marcado solo cuando la descripcion lo dice.
export const AvisosDescripcion = ({ detectado }) =>
  detectado?.avisos?.map((aviso) => (
    <p key={aviso} className="mt-3 rounded-lg bg-warning-500/10 px-3 py-1.5 text-[12px] text-warning-500">
      {aviso}
    </p>
  )) ?? null;
