import {
  despertarServidor,
  seguimientoServidor,
} from "../utils/servidor";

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
  // Si tarda más de 5 s se ve el aviso "Despertando el servidor…"
  const terminar = seguimientoServidor.empezar();

  try {
    return await pedirALaApi(ruta, opciones);
  } finally {
    terminar();
  }
};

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
    return await apiFetch(
      "/auth/google",
      {
        method: "POST",

        body: JSON.stringify({
          credential,
        }),
      }
    );
  };


// OBTENER USUARIO ACTUAL

export const obtenerUsuarioActual =
  async () => {
    return await apiFetch(
      "/auth/me"
    );
  };


// CERRAR SESIÓN

export const cerrarSesion =
  async () => {
    return await apiFetch(
      "/auth/logout",
      {
        method: "POST",
      }
    );
  };


// CERRAR SESIÓN EN TODOS LOS DISPOSITIVOS (incluido este)

export const cerrarSesionEnTodos =
  async () => {
    return await apiFetch(
      "/auth/logout-todos",
      {
        method: "POST",
      }
    );
  };


// ===================================
// FAMILIA (cuentas que comparten los gastos)
// ===================================

export const obtenerFamilia = async () =>
  await apiFetch("/familia");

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

export const obtenerResumenMensual =
  async (
    anio,
    mes
  ) => {
    return await apiFetch(
      `/resumen?anio=${anio}&mes=${mes}`
    );
  };


// Total de los últimos 6 meses hasta el pedido, con cuotas y fijos
// separados del resto.
export const obtenerEvolucionGastos =
  async (
    anio,
    mes
  ) => {
    return await apiFetch(
      `/resumen/evolucion?anio=${anio}&mes=${mes}`
    );
  };


// Cobros que se repiten igual todos los meses (suscripciones), con el
// total por mes y por año.
export const obtenerSuscripciones =
  async (
    anio,
    mes
  ) => {
    return await apiFetch(
      `/resumen/suscripciones?anio=${anio}&mes=${mes}`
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
    return await apiFetch(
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
    return await apiFetch(
      `/gastos?origenId=${origenId}&anio=${anio}&mes=${mes}`
    );
  };


// VENCIMIENTO DEL MES DE UN ORIGEN ("AAAA-MM-DD" o null)

export const obtenerVencimiento =
  async (origenId, anio, mes) => {
    const { fecha } = await apiFetch(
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
  await apiFetch("/gastos/categorias-sugeridas");


// OBTENER CATEGORÍAS

export const obtenerCategorias =
  async () => {
    return await apiFetch(
      "/categorias"
    );
  };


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
    return await apiFetch(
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
    return await apiFetch(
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


// ===================================
// COTIZACIÓN Y PAPELERA
// ===================================

// Última cotización usada en un gasto en dólares ({ cotizacion })
export const obtenerCotizacionSugerida = async () =>
  await apiFetch("/gastos/cotizacion");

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
  await apiFetch("/gastos/cotizacion/referencia");

export const restaurarCategoriaPapelera = async (id) =>
  await apiFetch(`/papelera/categorias/${id}/restaurar`, {
    method: "POST",
  });
