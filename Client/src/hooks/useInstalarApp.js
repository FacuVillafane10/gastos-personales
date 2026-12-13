import { useSyncExternalStore } from "react";

import {
  estadoInstalar,
  suscribir,
} from "../utils/instalar";

// { sePuede, mostrarTarjeta }: si se puede instalar la app en este
// dispositivo y si corresponde mostrar la tarjeta de invitación.
export const useInstalarApp = () => {
  const estado = useSyncExternalStore(
    suscribir,
    estadoInstalar
  );

  return {
    sePuede: estado[0] === "1",
    mostrarTarjeta: estado[1] === "1",
  };
};
