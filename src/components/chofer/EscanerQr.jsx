import { useEffect, useRef, useState } from "react";
import { useT } from "../../i18n/index.jsx";
import { codigoDelQr } from "../../lib/paseQr";
import { Button } from "../ui/Button";
import { CameraPickButton } from "../ui/CameraPickButton";

// Se prueba a varios tamanos: con un codigo que llena la imagen, los puntos se leen mejor reducidos.
const LADOS = [900, 450, 300];

// Busca un QR de pase en un fotograma o una foto. Devuelve el codigo, o null.
const leer = (jsQR, canvas, source, width, height) => {
  for (const lado of LADOS) {
    const escala = Math.min(1, lado / Math.max(width, height));
    canvas.width = Math.round(width * escala);
    canvas.height = Math.round(height * escala);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const imagen = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const codigo = codigoDelQr(jsQR(imagen.data, imagen.width, imagen.height)?.data);
    if (codigo) return codigo;
  }
  return null;
};

// Camara en vivo dentro de la pantalla. Si el celular no la deja abrir asi, se toma una foto del QR.
export const EscanerQr = ({ onCodigo, onCerrar }) => {
  const t = useT();
  const video = useRef(null);
  const canvas = useRef(document.createElement("canvas"));
  const [sinCamara, setSinCamara] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let parar = false;
    let stream = null;
    let timer = null;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        const { default: jsQR } = await import("jsqr");
        if (parar) return stream.getTracks().forEach((track) => track.stop());
        video.current.srcObject = stream;
        await video.current.play();
        const mirar = () => {
          if (parar) return;
          const { videoWidth, videoHeight } = video.current;
          const codigo = videoWidth ? leer(jsQR, canvas.current, video.current, videoWidth, videoHeight) : null;
          if (codigo) return onCodigo(codigo);
          timer = setTimeout(mirar, 200);
        };
        mirar();
      } catch {
        if (!parar) setSinCamara(true);
      }
    })();

    return () => {
      parar = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [onCodigo]);

  const foto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      const [{ default: jsQR }, imagen] = await Promise.all([import("jsqr"), createImageBitmap(file)]);
      const codigo = leer(jsQR, canvas.current, imagen, imagen.width, imagen.height);
      if (codigo) onCodigo(codigo);
      else setError(t("pase.photoNoQr"));
    } catch {
      setError(t("pase.photoNoQr"));
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {sinCamara ? (
        <>
          <p className="text-[13px] text-ink-300">{t("pase.noCamera")}</p>
          <CameraPickButton className="flex cursor-pointer items-center justify-center rounded-full bg-brand px-4 py-3 text-[15px] font-semibold text-brand-foreground" onChange={foto}>
            {t("pase.takePhoto")}
          </CameraPickButton>
        </>
      ) : (
        <>
          <video ref={video} playsInline muted className="aspect-square w-full rounded-2xl bg-black object-cover" />
          <p className="text-center text-[13px] text-ink-300">{t("pase.aim")}</p>
        </>
      )}
      {error && <p className="text-center text-[13px] text-danger-500">{error}</p>}
      <Button variant="ghost" onClick={onCerrar}>
        {t("pase.closeCamera")}
      </Button>
    </div>
  );
};
