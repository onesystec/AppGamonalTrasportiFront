import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { escucharFotoRecuperada } from "./lib/fotoRecuperada";
import { escucharVersionNueva } from "./lib/versionNueva";
import { PantallaDeError } from "./components/PantallaDeError.jsx";
import "./index.css";
import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { ImageViewerHost } from "./components/ui/ImageViewerHost.jsx";
import { AppSuspendida } from "./components/AppSuspendida.jsx";
import { IdiomaSync, LanguageProvider } from "./i18n/index.jsx";

escucharFotoRecuperada();
escucharVersionNueva();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <LanguageProvider>
          <PantallaDeError>
            <AuthProvider>
              <IdiomaSync />
              <ImageViewerHost />
              <AppSuspendida />
              <App />
            </AuthProvider>
          </PantallaDeError>
        </LanguageProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>
);
