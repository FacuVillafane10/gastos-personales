import { useEffect, useRef, useState } from "react";

const prefiereSinMovimiento = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Devuelve un número que va de 0 (o del valor anterior) hasta `valor` en
// `duracion` ms, frenando al final. Si el sistema pide menos movimiento,
// devuelve el valor directamente.
export const useContarHasta = (valor, duracion = 700) => {
  const [mostrado, setMostrado] = useState(
    prefiereSinMovimiento() ? valor : 0
  );

  const desdeRef = useRef(mostrado);

  useEffect(() => {
    if (prefiereSinMovimiento()) {
      desdeRef.current = valor;
      setMostrado(valor);

      return undefined;
    }

    const desde = desdeRef.current;
    const inicio = performance.now();
    let cuadro;

    const paso = (ahora) => {
      const avance = Math.min(
        (ahora - inicio) / duracion,
        1
      );

      // ease-out cúbico
      const suavizado = 1 - (1 - avance) ** 3;

      const actual = Math.round(
        desde + (valor - desde) * suavizado
      );

      desdeRef.current = actual;
      setMostrado(actual);

      if (avance < 1) {
        cuadro = requestAnimationFrame(paso);
      }
    };

    cuadro = requestAnimationFrame(paso);

    return () => cancelAnimationFrame(cuadro);
  }, [valor, duracion]);

  return mostrado;
};
