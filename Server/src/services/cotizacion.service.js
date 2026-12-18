// Cotizaciones de referencia del dólar (servicio público dolarapi.com,
// sin clave). No se envía ningún dato de la persona: es un GET a una
// lista pública. Se guarda en memoria 10 minutos para no repetir el
// pedido.

const URL_COTIZACIONES = "https://dolarapi.com/v1/dolares";

const DURACION_CACHE_MS = 10 * 60 * 1000;

const TIEMPO_MAXIMO_MS = 5000;

// casa de dolarapi → nombre que se muestra
const CASAS = [
  ["oficial", "Oficial"],
  ["bolsa", "MEP"],
  ["tarjeta", "Tarjeta"],
];

let cache = null;

export const reiniciarCache = () => {
  cache = null;
};

const aReferencias = (lista) => {
  if (!Array.isArray(lista)) {
    throw new Error("Respuesta inesperada del servicio de cotizaciones");
  }

  const referencias = [];

  for (const [casa, nombre] of CASAS) {
    const dato = lista.find((item) => item?.casa === casa);

    const venta = Number(dato?.venta);

    if (Number.isFinite(venta) && venta > 0) {
      referencias.push({
        casa,
        nombre,
        venta: Math.round(venta * 100) / 100,
        actualizada: dato.fechaActualizacion || null,
      });
    }
  }

  if (referencias.length === 0) {
    throw new Error("El servicio de cotizaciones no devolvió valores");
  }

  return referencias;
};

export const obtenerCotizacionesReferencia = async ({
  fetchFn = fetch,
  ahora = Date.now,
} = {}) => {
  if (cache && ahora() - cache.momento < DURACION_CACHE_MS) {
    return cache.referencias;
  }

  const respuesta = await fetchFn(URL_COTIZACIONES, {
    signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
    headers: { Accept: "application/json" },
  });

  if (!respuesta.ok) {
    throw new Error(
      `El servicio de cotizaciones respondió ${respuesta.status}`
    );
  }

  const referencias = aReferencias(await respuesta.json());

  cache = { momento: ahora(), referencias };

  return referencias;
};
