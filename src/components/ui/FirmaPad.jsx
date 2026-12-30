import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

// Recuadro para firmar con el dedo (o el mouse). onChange(true/false) avisa si hay un trazo de verdad.
// ref.current.toBlob() devuelve la firma sobre fondo blanco, chica (como mucho 600 x 190); ref.current.clear() la borra.
const ALTO = 190;
const MAX_ANCHO = 600;
const MIN_TRAZO_PX = 18;
const TINTA = "#111827";

export const FirmaPad = forwardRef(({ onChange, label }, ref) => {
  const canvasRef = useRef(null);
  const estado = useRef({ dibujando: false, ultimo: null, largo: 0, tinta: false, ratio: 1 });

  const preparar = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(ALTO * ratio);
    estado.current = { dibujando: false, ultimo: null, largo: 0, tinta: false, ratio };
  };

  useEffect(() => {
    preparar();
  }, []);

  // En puntos del canvas: si el telefono se gira y el recuadro cambia de ancho, el dedo y el trazo siguen coincidiendo.
  const punto = (e) => {
    const canvas = canvasRef.current;
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * canvas.width) / r.width, y: ((e.clientY - r.top) * canvas.height) / r.height };
  };

  const contexto = () => {
    const ctx = canvasRef.current.getContext("2d");
    ctx.lineWidth = 2.6 * estado.current.ratio;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = TINTA;
    ctx.fillStyle = TINTA;
    return ctx;
  };

  const empezar = (e) => {
    e.preventDefault();
    canvasRef.current.setPointerCapture?.(e.pointerId);
    const p = punto(e);
    estado.current.dibujando = true;
    estado.current.ultimo = p;
    const ctx = contexto();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.3 * estado.current.ratio, 0, Math.PI * 2);
    ctx.fill();
  };

  const mover = (e) => {
    const s = estado.current;
    if (!s.dibujando) return;
    e.preventDefault();
    const p = punto(e);
    const ctx = contexto();
    ctx.beginPath();
    ctx.moveTo(s.ultimo.x, s.ultimo.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    s.largo += Math.hypot(p.x - s.ultimo.x, p.y - s.ultimo.y) / s.ratio;
    s.ultimo = p;
    if (!s.tinta && s.largo >= MIN_TRAZO_PX) {
      s.tinta = true;
      onChange?.(true);
    }
  };

  const terminar = () => {
    estado.current.dibujando = false;
    estado.current.ultimo = null;
  };

  useImperativeHandle(ref, () => ({
    clear: () => {
      preparar();
      onChange?.(false);
    },
    toBlob: () =>
      new Promise((resolve, reject) => {
        const origen = canvasRef.current;
        const escala = Math.min(1, MAX_ANCHO / origen.width, ALTO / origen.height);
        const copia = document.createElement("canvas");
        copia.width = Math.round(origen.width * escala);
        copia.height = Math.round(origen.height * escala);
        const ctx = copia.getContext("2d");
        // Fondo blanco: el canvas es transparente y la firma negra no se veria sobre un fondo oscuro.
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, copia.width, copia.height);
        ctx.drawImage(origen, 0, 0, copia.width, copia.height);
        // Safari no sabe generar WebP y devuelve PNG; el servidor la convierte siempre a WebP.
        copia.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("firma"))), "image/webp", 0.85);
      }),
  }));

  return (
    <canvas
      ref={canvasRef}
      aria-label={label}
      onPointerDown={empezar}
      onPointerMove={mover}
      onPointerUp={terminar}
      onPointerCancel={terminar}
      style={{ height: ALTO, touchAction: "none" }}
      className="w-full cursor-crosshair rounded-xl border border-dashed border-line/40 bg-white"
    />
  );
});
FirmaPad.displayName = "FirmaPad";
