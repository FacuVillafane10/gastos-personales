import { useEffect, useRef, useState } from "react";

// Devuelve un número que va de 0 (o del valor anterior) hasta `valor` en
// `duracion` ms, frenando al final.
// - activo: mientras sea false se queda en 0 (por ejemplo, hasta que el
//   gráfico entre en pantalla).
// - retraso: ms de espera antes de empezar (para escalonar filas).
// Cuenta también con "reducir movimiento": un número que cambia no se
// desplaza por la pantalla. Lo que sí se desplaza (barras que crecen,
// bloques que suben) se reemplaza por un fundido en el CSS.
export const useContarHasta = (
  valor,
  duracion = 700,
  { activo = true, retraso = 0 } = {}
) => {
  const [mostrado, setMostrado] = useState(0);

  const desdeRef = useRef(0);

  useEffect(() => {
    if (!activo) {
      return undefined;
    }

    const desde = desdeRef.current;
    let cuadro;
    let inicio = null;

    const paso = (ahora) => {
      if (inicio === null) {
        inicio = ahora + retraso;
      }

      const avance = Math.min(
        Math.max((ahora - inicio) / duracion, 0),
        1
      );

      // ease-out suave (cuadrático): el número se ve avanzar todo el tiempo
      const suavizado = 1 - (1 - avance) ** 2;

      // los pasos intermedios van redondeados; el último es el valor
      // exacto (para no perder los centavos de los dólares)
      const actual =
        avance === 1
          ? valor
          : Math.round(desde + (valor - desde) * suavizado);

      desdeRef.current = actual;
      setMostrado(actual);

      if (avance < 1) {
        cuadro = requestAnimationFrame(paso);
      }
    };

    cuadro = requestAnimationFrame(paso);

    return () => cancelAnimationFrame(cuadro);
  }, [valor, duracion, activo, retraso]);

  return mostrado;
};
