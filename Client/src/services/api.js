import {
  despertarServidor,
  seguimientoServidor,
} from "../utils/servidor";
import { crearCache } from "../utils/cache";
import {
  olvidarSesion,
  recordarSesion,
} from "../utils/sesion";

const API_URL = import.meta.env.VITE_API_URL;


// Pedido silencioso al abrir la página para que Render prenda el
// servidor mientras la persona elige la cuenta (ver utils/servidor.js).
export const despertarApi = () =>
  despertarServidor(API_URL);


// ===================================
// FUNCIÓN GENERAL PARA LA API
// ===================================

const apiFetch = async (
  ruta,
  opciones = {}
) => {
  // Si tarda más de 5 s se ve un aviso de demora
  const terminar = seguimientoServidor.empezar();

  const esCambio =
    (opciones.method || "GET") !== "GET";

  // Se vacía antes y después: lo pedido mientras se guarda también
  // puede traer datos anteriores al cambio.
  if (esCambio) cache.vaciar();

  try {
    return await pedirALaApi(ruta, opciones);
  } finally {
    if (esCambio) cache.vaciar();

    terminar();
  }
};


// ===================================
// RESPUESTAS GUARDADAS EN MEMORIA
// ===================================

const cache = crearCache();

// Datos que casi no cambian: se reutiliza la respuesta unos minutos.
const apiGuardada = (ruta) =>
  cache.obtener(ruta, () => apiFetch(ruta));

// Datos que se editan: solo se reutiliza lo que se acaba de pedir, para
// aprovechar la precarga (ver precargarOrigen).
const VIGENCIA_PRECARGA_MS = 15 * 1000;

const apiReciente = (ruta) =>
  cache.obtener(
    ruta,
    () => apiFetch(ruta),
    VIGENCIA_PRECARGA_MS
  );

// Datos que se piden siempre, pero se guardan para mostrarlos mientras
// llegan los nuevos (se leen con respuestaGuardada).
const apiActualizada = (ruta) =>
  cache.actualizar(ruta, () => apiFetch(ruta));

const pedirALaApi = async (
  ruta,
  opciones
) => {
  const response = await fetch(
    `${API_URL}${ruta}`,
    {
      ...opciones,

      // Envía la cookie HttpOnly
      // al backend
      credentials: "include",

      headers: {
        ...(opciones.body && {
          "Content-Type":
            "application/json",
        }),

        ...opciones.headers,
      },
    }
  );

  let data = null;

  const contentType =
    response.headers.get(
      "content-type"
    );

  if (
    contentType &&
    contentType.includes(
      "application/json"
    )
  ) {
    data = await response.json();
  }

  if (response.status === 401) {
    olvidarSesion();
  }

  // Sesión vencida en una pantalla privada: volver al login.
  // Las rutas /auth/* manejan su propio 401 (login, verificación).
  if (
    response.status === 401 &&
    !ruta.startsWith("/auth/")
  ) {
    window.location.assign(
      "/login?expirada=1"
    );
  }

  if (!response.ok) {
    const error = new Error(
      data?.error ||
        "Ocurrió un error al comunicarse con el servidor"
    );

    error.status =
      response.status;

    throw error;
  }

  return data;
};


// ===================================
// AUTENTICACIÓN
// ===================================


// INGRESAR CON GOOGLE (credential: el token que da el botón de
// Google). La primera vez también crea la cuenta.

export const ingresarConGoogle =
  async (credential) => {
    const data = await apiFetch(
      "/auth/google",
      {
        method: "POST",

        body: JSON.stringify({
          credential,
        }),
      }
    );

    recordarSesion();

    return data;
  };


// OBTENER USUARIO ACTUAL

export const obtenerUsuarioActual =
  async () => {
    const usuario = await apiGuardada(
      "/auth/me"
    );

    recordarSesion();

    return usuario;
  };


// CERRAR SESIÓN

export const cerrarSesion =
  async () => {
    const data = await apiFetch(
      "/auth/logout",
      {
        method: "POST",
      }
    );

    olvidarSesion();

    return data;
  };


// CERRAR SESIÓN EN TODOS LOS DISPOSITIVOS (incluido este)

export const cerrarSesionEnTodos =
  async () => {
    const data = await apiFetch(
      "/auth/logout-todos",
      {
        method: "POST",
      }
    );

    olvidarSesion();

    return data;
  };


// ===================================
// COPIA DE SEGURIDAD (todos los datos de la cuenta)
// ===================================

// Sin caché: siempre se pide la copia al momento.
export const obtenerCopiaSeguridad = async () =>
  await apiFetch("/copia-seguridad");


// ===================================
// FAMILIA (cuentas que comparten los gastos)
// ===================================

export const obtenerFamilia = async () =>
  await apiFetch("/familia");

// La misma, reutilizando la respuesta unos minutos
export const obtenerFamiliaGuardada = async () =>
  await apiGuardada("/familia");

export const invitarAFamilia = async (email) =>
  await apiFetch("/familia/invitaciones", {
    method: "POST",
    body: JSON.stringify({ email }),
  });

export const cancelarInvitacionFamilia = async (id) =>
  await apiFetch(`/familia/invitaciones/${id}`, {
    method: "DELETE",
  });

export const quitarMiembroFamilia = async (id) =>
  await apiFetch(`/familia/miembros/${id}`, {
    method: "DELETE",
  });

export const salirDeFamilia = async () =>
  await apiFetch("/familia/salir", {
    method: "POST",
  });

export const elegirFamilia = async (cuentaId) =>
  await apiFetch("/familia/activa", {
    method: "PUT",
    body: JSON.stringify({ cuentaId }),
  });

// ===================================
// RESUMEN
// ===================================

const rutasResumen = (anio, mes) => ({
  resumen: `/resumen?anio=${anio}&mes=${mes}`,
  evolucion: `/resumen/evolucion?anio=${anio}&mes=${mes}`,
  suscripciones: `/resumen/suscripciones?anio=${anio}&mes=${mes}`,
});

// Lo último que se vio de ese mes (null en lo que no se tenga), para
// mostrarlo al instante mientras se actualiza.
export const leerMesGuardado = (anio, mes) => {
  const rutas = rutasResumen(anio, mes);

  return {
    resumen: cache.leer(rutas.resumen),
    evolucion: cache.leer(rutas.evolucion),
    suscripciones: cache.leer(rutas.suscripciones),
  };
};

export const obtenerResumenMensual =
  async (
    anio,
    mes
  ) => {
    return await apiActualizada(
      rutasResumen(anio, mes).resumen
    );
  };


// Total de los últimos 6 meses hasta el pedido, con cuotas y fijos
// separados del resto.
export const obtenerEvolucionGastos =
  async (
    anio,
    mes
  ) => {
    return await apiActualizada(
      rutasResumen(anio, mes).evolucion
    );
  };


// Cobros que se repiten igual todos los meses (suscripciones), con el
// total por mes y por año.
export const obtenerSuscripciones =
  async (
    anio,
    mes
  ) => {
    return await apiActualizada(
      rutasResumen(anio, mes).suscripciones
    );
  };


// ===================================
// ORÍGENES
// ===================================


// CREAR ORIGEN (esTarjeta es opcional: si no se manda queda sin marcar)

export const crearOrigen =
  async (
    nombre,
    esTarjeta
  ) => {
    return await apiFetch(
      "/origenes",
      {
        method: "POST",

        body: JSON.stringify({
          nombre,
          esTarjeta,
        }),
      }
    );
  };


// OBTENER ORIGEN

export const obtenerOrigen =
  async (
    id
  ) => {
    return await apiGuardada(
      `/origenes/${id}`
    );
  };


// LISTAR ORÍGENES ACTIVOS

export const obtenerOrigenes =
  async () => {
    return await apiFetch(
      "/origenes"
    );
  };


// RENOMBRAR ORIGEN O CAMBIAR SU TILDE DE TARJETA
// cambios: { nombre, esTarjeta } (lo que no se manda queda igual).
// También acepta solo el nombre como texto.

export const actualizarOrigen =
  async (
    id,
    cambios
  ) => {
    return await apiFetch(
      `/origenes/${id}`,
      {
        method: "PUT",

        body: JSON.stringify(
          typeof cambios === "string"
            ? { nombre: cambios }
            : cambios
        ),
      }
    );
  };


// ELIMINAR (DESACTIVAR) ORIGEN

export const eliminarOrigen =
  async (
    id
  ) => {
    return await apiFetch(
      `/origenes/${id}`,
      {
        method: "DELETE",
      }
    );
  };


// ===================================
// GASTOS
// ===================================


// OBTENER GASTOS MENSUALES

export const obtenerGastosMensuales =
  async (
    origenId,
    anio,
    mes
  ) => {
    return await apiReciente(
      `/gastos?origenId=${origenId}&anio=${anio}&mes=${mes}`
    );
  };


// VENCIMIENTO DEL MES DE UN ORIGEN ("AAAA-MM-DD" o null)

export const obtenerVencimiento =
  async (origenId, anio, mes) => {
    const { fecha } = await apiReciente(
      `/gastos/vencimiento?origenId=${origenId}&anio=${anio}&mes=${mes}`
    );

    return fecha;
  };


// CARGAR CUOTAS SIGUIENTES
// (las cuotas que faltan de los gastos en cuotas del mes)
// ids: solo esos gastos (null = todos). cantidad: solo las próximas N
// cuotas de cada uno (null = todas las que faltan).

export const cargarCuotasSiguientes =
  async (
    origenId,
    anio,
    mes,
    { ids = null, cantidad = null } = {}
  ) => {
    return await apiFetch(
      "/gastos/cuotas-siguientes",
      {
        method: "POST",

        body: JSON.stringify({
          origenId,
          anio,
          mes,
          ids,
          cantidad,
        }),
      }
    );
  };


// GUARDAR CAMBIOS DE GASTOS

export const guardarCambiosGastos =
  async (
    origenId,
    cambios
  ) => {
    return await apiFetch(
      "/gastos/cambios",
      {
        method: "POST",

        body: JSON.stringify({
          origenId,
          ...cambios,
        }),
      }
    );
  };


// ===================================
// CATEGORÍAS
// ===================================


// REGLAS DE IMPORTACIÓN
// ("si la descripción empieza con ... → nombre y categoría")

export const obtenerReglas = async () =>
  await apiFetch("/reglas");

export const crearRegla = async (regla) =>
  await apiFetch("/reglas", {
    method: "POST",
    body: JSON.stringify(regla),
  });

export const actualizarRegla = async (id, regla) =>
  await apiFetch(`/reglas/${id}`, {
    method: "PUT",
    body: JSON.stringify(regla),
  });

export const eliminarRegla = async (id) =>
  await apiFetch(`/reglas/${id}`, {
    method: "DELETE",
  });


// GASTOS FIJOS (se cargan solos cada mes)

export const obtenerGastosFijos = async () =>
  await apiFetch("/gastos-fijos");

export const actualizarGastoFijo = async (id, datos) =>
  await apiFetch(`/gastos-fijos/${id}`, {
    method: "PUT",
    body: JSON.stringify(datos),
  });

export const eliminarGastoFijo = async (id) =>
  await apiFetch(`/gastos-fijos/${id}`, {
    method: "DELETE",
  });


// CATEGORÍA USADA ÚLTIMAMENTE PARA CADA DESCRIPCIÓN
// { "super mami": 3, ... }

export const obtenerCategoriasSugeridas = async () =>
  await apiGuardada("/gastos/categorias-sugeridas");


// OBTENER CATEGORÍAS

export const obtenerCategorias =
  async () => {
    return await apiFetch(
      "/categorias"
    );
  };

// Las mismas, reutilizando la respuesta unos minutos (Administrar usa la
// de arriba para mostrar siempre lo último).
export const obtenerCategoriasGuardadas = async () =>
  await apiGuardada("/categorias");


// CREAR CATEGORÍA

export const crearCategoria =
  async (
    nombre
  ) => {
    return await apiFetch(
      "/categorias",
      {
        method: "POST",

        body: JSON.stringify({
          nombre,
        }),
      }
    );
  };


// RENOMBRAR CATEGORÍA

export const actualizarCategoria =
  async (
    id,
    nombre
  ) => {
    return await apiFetch(
      `/categorias/${id}`,
      {
        method: "PUT",

        body: JSON.stringify({
          nombre,
        }),
      }
    );
  };


// PRESUPUESTO MENSUAL DE UNA CATEGORÍA (null o 0 lo quita)

export const guardarPresupuestoCategoria =
  async (id, presupuesto) => {
    return await apiFetch(
      `/categorias/${id}/presupuesto`,
      {
        method: "PUT",

        body: JSON.stringify({
          presupuesto,
        }),
      }
    );
  };


// ELIMINAR (DESACTIVAR) CATEGORÍA

export const eliminarCategoria =
  async (
    id
  ) => {
    return await apiFetch(
      `/categorias/${id}`,
      {
        method: "DELETE",
      }
    );
  };

// ===================================
// INGRESOS
// ===================================


// OBTENER INGRESOS MENSUALES

export const obtenerIngresosMensuales =
  async (
    anio,
    mes
  ) => {
    return await apiReciente(
      `/ingresos?anio=${anio}&mes=${mes}`
    );
  };


// GUARDAR CAMBIOS DE INGRESOS

export const guardarCambiosIngresos =
  async (
    cambios
  ) => {
    return await apiFetch(
      "/ingresos/cambios",
      {
        method: "POST",

        body: JSON.stringify(
          cambios
        ),
      }
    );
  };


// ===================================
// AHORROS
// ===================================


// OBTENER AHORROS DEL MES (y acumulado anterior)

export const obtenerAhorrosMensuales =
  async (
    anio,
    mes
  ) => {
    return await apiReciente(
      `/ahorros?anio=${anio}&mes=${mes}`
    );
  };


// GUARDAR CAMBIOS DE AHORROS

export const guardarCambiosAhorros =
  async (
    cambios
  ) => {
    return await apiFetch(
      "/ahorros/cambios",
      {
        method: "POST",

        body: JSON.stringify(
          cambios
        ),
      }
    );
  };


// METAS DE AHORRO (el avance viene con obtenerAhorrosMensuales)

const enviarMeta = (ruta, method, meta) =>
  apiFetch(ruta, {
    method,
    body: JSON.stringify(meta),
  });

export const crearMetaAhorro = async (meta) =>
  await enviarMeta("/ahorros/metas", "POST", meta);

export const actualizarMetaAhorro = async (id, meta) =>
  await enviarMeta(`/ahorros/metas/${id}`, "PUT", meta);

export const eliminarMetaAhorro = async (id) =>
  await apiFetch(`/ahorros/metas/${id}`, {
    method: "DELETE",
  });


// ===================================
// COTIZACIÓN Y PAPELERA
// ===================================

// Última cotización usada en un gasto en dólares ({ cotizacion })
export const obtenerCotizacionSugerida = async () =>
  await apiGuardada("/gastos/cotizacion");

export const obtenerPapelera = async () =>
  await apiFetch("/papelera");

export const restaurarGastoPapelera = async (id) =>
  await apiFetch(`/papelera/gastos/${id}/restaurar`, {
    method: "POST",
  });

export const restaurarOrigenPapelera = async (id) =>
  await apiFetch(`/papelera/origenes/${id}/restaurar`, {
    method: "POST",
  });

// Cotizaciones de referencia del dólar: { referencias: [{ casa, nombre,
// venta }] } (oficial, MEP y tarjeta)
export const obtenerCotizacionesReferencia = async () =>
  await apiGuardada("/gastos/cotizacion/referencia");

export const restaurarCategoriaPapelera = async (id) =>
  await apiFetch(`/papelera/categorias/${id}/restaurar`, {
    method: "POST",
  });


// ===================================
// PRECARGA
// ===================================

// Se piden los datos de una sección al apoyar el dedo o el mouse en su
// tarjeta, un instante antes del clic. Si falla no pasa nada: la sección
// los vuelve a pedir y muestra el error.

const enSilencio = (pedidos) => {
  Promise.allSettled(pedidos);
};

export const precargarOrigen = (id, anio, mes) =>
  enSilencio([
    obtenerOrigen(id),
    obtenerGastosMensuales(id, anio, mes),
    obtenerVencimiento(id, anio, mes),
    obtenerCategoriasGuardadas(),
    obtenerCategoriasSugeridas(),
    obtenerCotizacionSugerida(),
  ]);

export const precargarIngresos = (anio, mes) =>
  enSilencio([obtenerIngresosMensuales(anio, mes)]);

export const precargarAhorros = (anio, mes) =>
  enSilencio([obtenerAhorrosMensuales(anio, mes)]);
