import { createContext, useContext } from "react";

// true mientras hay una pantalla superpuesta (un servicio, un peaje...) abierta sobre la vista de atras (ver backgroundLocation en App.jsx).
export const OverlayAbiertoContext = createContext(false);
export const useOverlayAbierto = () => useContext(OverlayAbiertoContext);
