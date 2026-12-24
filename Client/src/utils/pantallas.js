import { lazy } from "react";

import PantallaNoDisponible from "../components/PantallaNoDisponible";

// Pantallas que se bajan aparte, para que la primera carga traiga solo
// lo necesario.

export const pantallaDiferida = (importar) => {
  const Pantalla = lazy(() =>
    importar().catch(() => ({ default: PantallaNoDisponible }))
  );

  // La baja por adelantado; si falla, se intenta de nuevo al abrirla
  Pantalla.precargar = () => importar().catch(() => {});

  return Pantalla;
};

// Precarga cuando el navegador no tiene nada más urgente que hacer
export const precargarEnReposo = (pantallas) => {
  const precargar = () =>
    pantallas.forEach((pantalla) => pantalla.precargar());

  // Safari no tiene requestIdleCallback
  if (!window.requestIdleCallback) {
    const id = setTimeout(precargar, 1500);

    return () => clearTimeout(id);
  }

  const id = window.requestIdleCallback(precargar, { timeout: 4000 });

  return () => window.cancelIdleCallback(id);
};
