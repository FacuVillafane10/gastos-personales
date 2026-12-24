// Lleva la pantalla a una fila recién agregada y deja el cursor en su
// campo marcado con data-foco (en el celular abre el teclado). Hay que
// llamarla dentro del mismo toque, con la fila ya dibujada (flushSync):
// si no, el celular no abre el teclado.
export const enfocarFila = (filaId) => {
  const campo = document.querySelector(
    `[data-foco="${filaId}"]`
  );

  if (!campo) return;

  campo.focus({ preventScroll: true });

  campo.scrollIntoView({
    block: "center",
    behavior: "smooth",
  });
};
