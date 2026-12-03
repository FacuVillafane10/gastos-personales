// Tema claro u oscuro.
// - Si la persona eligió uno con el botón, se guarda en este navegador
//   y gana sobre el del dispositivo.
// - Si nunca eligió, se sigue el modo del dispositivo.
// El CSS lee el atributo data-tema de <html> (ver global.css). index.html
// aplica la elección guardada antes de dibujar, para que no parpadee.

const CLAVE = "tema";

const COLOR_BARRA = {
  claro: "#f3f5f2",
  oscuro: "#141917",
};

const consultaOscuro = () =>
  window.matchMedia?.("(prefers-color-scheme: dark)");

export const temaGuardado = () => {
  try {
    const valor = localStorage.getItem(CLAVE);

    return valor === "claro" || valor === "oscuro"
      ? valor
      : null;
  } catch {
    return null;
  }
};

export const temaDelDispositivo = () =>
  consultaOscuro()?.matches ? "oscuro" : "claro";

export const temaActual = () =>
  temaGuardado() ?? temaDelDispositivo();

// Pone el atributo en <html> y el color de la barra del navegador.
export const aplicarTema = (tema) => {
  const raiz = document.documentElement;

  if (tema) {
    raiz.dataset.tema = tema;
  } else {
    delete raiz.dataset.tema;
  }

  const efectivo = tema ?? temaDelDispositivo();

  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((meta) => {
      meta.setAttribute("content", COLOR_BARRA[efectivo]);
    });

  window.dispatchEvent(
    new CustomEvent("cambio-tema", { detail: efectivo })
  );
};

export const elegirTema = (tema) => {
  try {
    localStorage.setItem(CLAVE, tema);
  } catch {
    // sin almacenamiento (modo privado): el cambio vale hasta recargar
  }

  aplicarTema(tema);
};

// Avisa cuando cambia el tema (por el botón o por el dispositivo).
export const escucharTema = (alCambiar) => {
  const porBoton = (evento) => alCambiar(evento.detail);

  const porDispositivo = () => {
    if (!temaGuardado()) {
      aplicarTema(null);
    }
  };

  window.addEventListener("cambio-tema", porBoton);

  const consulta = consultaOscuro();

  consulta?.addEventListener?.("change", porDispositivo);

  return () => {
    window.removeEventListener("cambio-tema", porBoton);
    consulta?.removeEventListener?.("change", porDispositivo);
  };
};
