import { useEffect, useRef, useState } from "react";

// Devuelve [ref, enPantalla]: enPantalla pasa a true la primera vez que el
// elemento entra en la pantalla y ya no vuelve a false. Sin
// IntersectionObserver, es true de entrada.
export const useEnPantalla = (margen = "0px 0px -15% 0px") => {
  const ref = useRef(null);

  const [enPantalla, setEnPantalla] = useState(
    () =>
      typeof window !== "undefined" &&
      !("IntersectionObserver" in window)
  );

  useEffect(() => {
    if (enPantalla || !ref.current) {
      return undefined;
    }

    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting) {
          setEnPantalla(true);
          observador.disconnect();
        }
      },
      { rootMargin: margen }
    );

    observador.observe(ref.current);

    return () => observador.disconnect();
  }, [enPantalla, margen]);

  return [ref, enPantalla];
};
