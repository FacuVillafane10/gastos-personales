// La API está en el plan gratis de Render, que apaga el servidor
// después de un rato sin uso. El primer pedido lo vuelve a prender y
// puede tardar cerca de un minuto. Acá está lo necesario para:
// - despertarlo apenas se abre la página (mientras la persona elige
//   la cuenta de Google), sin mostrar nada;
// - avisar que hay una demora si un pedido tarda más de 5 s, en vez de
//   que la app parezca trabada (ver components/AvisoServidor.jsx).

export const DEMORA_AVISO_MS = 5000;


// ===================================
// SEGUIMIENTO DE PEDIDOS LENTOS
// ===================================

// Lleva la cuenta de los pedidos que pasaron la demora y todavía no
// terminaron. El aviso se ve mientras haya al menos uno.
export const crearSeguimiento = ({
  demoraMs = DEMORA_AVISO_MS,
  programar = (fn, ms) => setTimeout(fn, ms),
  cancelar = (id) => clearTimeout(id),
} = {}) => {
  let lentos = 0;
  const oyentes = new Set();

  const avisar = () => {
    for (const oyente of oyentes) oyente();
  };

  // Se llama al empezar un pedido. Devuelve la función que hay que
  // llamar cuando termina (bien o mal); llamarla más de una vez no
  // hace nada.
  const empezar = () => {
    let lento = false;
    let terminado = false;

    const temporizador = programar(() => {
      if (terminado) return;

      lento = true;
      lentos += 1;
      avisar();
    }, demoraMs);

    return () => {
      if (terminado) return;

      terminado = true;
      cancelar(temporizador);

      if (lento) {
        lentos -= 1;
        avisar();
      }
    };
  };

  // Para useSyncExternalStore
  const suscribir = (oyente) => {
    oyentes.add(oyente);

    return () => oyentes.delete(oyente);
  };

  const hayPedidosLentos = () => lentos > 0;

  return { empezar, suscribir, hayPedidosLentos };
};

// El que usa la app
export const seguimientoServidor = crearSeguimiento();


// ===================================
// DESPERTAR EL SERVIDOR
// ===================================

// Pide "<API>/despertar": no es ninguna ruta, así que el servidor
// contesta 404 al instante, sin tocar la base, la sesión ni el límite
// de intentos del ingreso. Va por /api/ para que en producción pase por
// el reenvío de Vercel a Render (la raíz "/" de Render no pasa).
// Alcanza para que Render lo prenda. Va sin la cookie de sesión y
// cualquier error se ignora: es un pedido silencioso.
export const despertarServidor = async (
  apiUrl,
  hacerFetch = (...args) => fetch(...args)
) => {
  if (!apiUrl) return;

  try {
    await hacerFetch(`${apiUrl.replace(/\/+$/, "")}/despertar`, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
    });
  } catch {
    // sin conexión o el servidor todavía arrancando: no se muestra nada
  }
};
