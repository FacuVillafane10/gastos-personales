// Copia en memoria de lo último que contestó la API, para que volver a
// una sección no la haga esperar de nuevo. Se pierde al recargar la
// página: no se guarda nada en el dispositivo.
//
// Cualquier cambio que se guarda la vacía entera (ver services/api.js),
// así nunca se muestran importes anteriores a un cambio propio.

// Cuánto vale una respuesta sin volver a pedirla
export const VIGENCIA_MS = 2 * 60 * 1000;

// Hasta cuándo sirve para mostrar algo mientras se actualiza
export const EDAD_MAXIMA_MS = 10 * 60 * 1000;

export const crearCache = ({ ahora = Date.now } = {}) => {
  // clave → { valor, momento }
  const guardados = new Map();

  // clave → promesa del pedido en curso
  const enCurso = new Map();

  const leer = (clave, edadMaxima = EDAD_MAXIMA_MS) => {
    const guardado = guardados.get(clave);

    return guardado && ahora() - guardado.momento < edadMaxima
      ? guardado.valor
      : null;
  };

  // Pide siempre a la API y guarda la respuesta. Dos pedidos iguales a
  // la vez se resuelven con uno solo.
  const actualizar = (clave, pedir) => {
    if (enCurso.has(clave)) return enCurso.get(clave);

    const pedido = pedir()
      .then((valor) => {
        // Si la caché se vació mientras tanto, la respuesta puede ser
        // anterior al cambio: se devuelve pero no se guarda.
        if (enCurso.get(clave) === pedido) {
          guardados.set(clave, { valor, momento: ahora() });
        }

        return valor;
      })
      .finally(() => {
        if (enCurso.get(clave) === pedido) enCurso.delete(clave);
      });

    enCurso.set(clave, pedido);

    return pedido;
  };

  // Usa la respuesta guardada si todavía vale; si no, la pide.
  const obtener = async (clave, pedir, vigencia = VIGENCIA_MS) =>
    leer(clave, vigencia) ?? (await actualizar(clave, pedir));

  const vaciar = () => {
    guardados.clear();
    enCurso.clear();
  };

  return { leer, obtener, actualizar, vaciar };
};
