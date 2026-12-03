import { useEffect, useRef, useState } from "react";

// Anima cada fila de una lista cuando ESA fila entra en pantalla (no
// cuando entra la lista entera), así en el celular no se anima nada
// fuera de la vista.
// Las filas llevan data-cascada="<clave>". Devuelve [ref, retrasos]:
// retrasos[clave] existe cuando la fila ya entró, y vale el retraso en ms.
// Si entran varias juntas (por ejemplo, en la compu), se escalonan de
// arriba hacia abajo con `paso` ms entre una y otra.
export const useCascada = ({
  paso = 110,
  margen = "0px 0px -15% 0px",
} = {}) => {
  const ref = useRef(null);

  const [retrasos, setRetrasos] = useState({});

  useEffect(() => {
    const contenedor = ref.current;

    if (!contenedor) {
      return undefined;
    }

    const filas = [
      ...contenedor.querySelectorAll("[data-cascada]"),
    ];

    if (!("IntersectionObserver" in window)) {
      setRetrasos(
        Object.fromEntries(
          filas.map((fila) => [fila.dataset.cascada, 0])
        )
      );

      return undefined;
    }

    const observador = new IntersectionObserver(
      (entradas) => {
        const nuevas = entradas
          .filter((entrada) => entrada.isIntersecting)
          .sort(
            (a, b) =>
              a.boundingClientRect.top -
              b.boundingClientRect.top
          );

        if (nuevas.length === 0) {
          return;
        }

        nuevas.forEach((entrada) =>
          observador.unobserve(entrada.target)
        );

        setRetrasos((anteriores) => {
          const siguientes = { ...anteriores };

          nuevas.forEach((entrada, indice) => {
            siguientes[entrada.target.dataset.cascada] =
              indice * paso;
          });

          return siguientes;
        });
      },
      { rootMargin: margen }
    );

    filas.forEach((fila) => observador.observe(fila));

    return () => observador.disconnect();
  }, [paso, margen]);

  return [ref, retrasos];
};
