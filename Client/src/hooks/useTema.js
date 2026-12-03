import { useEffect, useState } from "react";

import {
  elegirTema,
  escucharTema,
  temaActual,
} from "../utils/tema";

// Devuelve [tema, alternar]: el tema que se ve ("claro" u "oscuro") y una
// función que pasa al otro y lo recuerda.
export const useTema = () => {
  const [tema, setTema] = useState(temaActual);

  useEffect(() => escucharTema(setTema), []);

  const alternar = () =>
    elegirTema(tema === "oscuro" ? "claro" : "oscuro");

  return [tema, alternar];
};
