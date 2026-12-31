import { Component } from "react";
import { useLanguage } from "../i18n/index.jsx";
import { esFalloDeCarga, recargarUnaVez } from "../lib/versionNueva";
import { Button } from "./ui/Button";

// detalle: el texto tecnico del error, chico, para que una foto de la pantalla diga que fallo.
const Aviso = ({ detalle }) => {
  const { t } = useLanguage();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-[15px] text-ink-100">{t("error.screen")}</p>
      <Button className="!w-auto" onClick={() => window.location.reload()}>
        {t("error.reload")}
      </Button>
      <p className="max-w-md break-words text-[11px] text-ink-400">{detalle}</p>
    </div>
  );
};

// Sin esto, cualquier error al dibujar una pantalla deja la app en blanco.
export class PantallaDeError extends Component {
  state = { detalle: null };

  static getDerivedStateFromError(error) {
    return { detalle: String(error?.message ?? error).slice(0, 300) };
  }

  componentDidCatch(error) {
    if (esFalloDeCarga(error)) recargarUnaVez();
  }

  render() {
    return this.state.detalle == null ? this.props.children : <Aviso detalle={this.state.detalle} />;
  }
}
