// Cuánto se espera a que el teclado termine de abrirse
const ESPERA_TECLADO_MS = 1500;

// El teclado achica la pantalla de a poco: se acomoda al quedar quieta
const PAUSA_MS = 80;

const centrar = (campo) =>
  campo.scrollIntoView({
    block: "center",
    behavior: "smooth",
  });

// El teclado del celular se abre después de enfocar y tapa la mitad de
// abajo, justo donde quedó centrado el campo. Al achicarse la parte
// visible se vuelve a centrar, ahora en lo que quedó libre.
const centrarAlAbrirTeclado = (campo) => {
  const visible = window.visualViewport;

  if (!visible) return;

  let pausa;

  const alCambiar = () => {
    clearTimeout(pausa);

    pausa = setTimeout(() => {
      if (document.activeElement === campo) centrar(campo);
    }, PAUSA_MS);
  };

  visible.addEventListener("resize", alCambiar);

  setTimeout(
    () => visible.removeEventListener("resize", alCambiar),
    ESPERA_TECLADO_MS
  );
};

// Lleva la pantalla a una fila recién agregada y deja el cursor en su
// campo marcado con data-foco (en el celular abre el teclado). Hay que
// llamarla dentro del mismo toque, con la fila ya dibujada (flushSync):
// si no, el celular no abre el teclado.
export const enfocarFila = (filaId) => {
  const campo = document.querySelector(
    `[data-foco="${filaId}"]`
  );

  if (!campo) return;

  centrarAlAbrirTeclado(campo);

  campo.focus({ preventScroll: true });

  centrar(campo);
};
