import {
  cargarCuotasSiguientes,
  obtenerGastosMensuales,
  obtenerVencimiento,
  obtenerCategoriasSugeridas,
  guardarCambiosGastos,
  obtenerCotizacionSugerida,
} from "../repositories/gasto.repository.js";
import {
  calcularMontoEnPesos,
  hayDatoDolar,
} from "../utils/dolares.js";
import { generarFijos } from "../repositories/gastoFijo.repository.js";
import {
  fechaValida,
  normalizarLote,
  validarPeriodo,
} from "./validaciones.js";

// Mismo tope que "cargar cuotas siguientes"
const MAX_CUOTAS = 120;

const validarOrigenId = (origenId) => {
  const id = Number(origenId);

  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("El origen es inválido");
  }

  return id;
};

export const normalizarGasto = (gasto, requiereId = false) => {
  let id;

  if (requiereId) {
    id = Number(gasto.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("El ID del gasto es inválido");
    }
  }

  const descripcion = gasto.descripcion?.trim();

  if (!descripcion) {
    throw new Error("La descripción es obligatoria");
  }

  if (descripcion.length > 255) {
    throw new Error(
      "La descripción no puede superar los 255 caracteres"
    );
  }

  // Gasto en dólares: el importe en pesos lo calcula el servidor
  // (USD × cotización) y reemplaza al que mande el cliente.
  let monto;
  let montoUsd = null;
  let cotizacion = null;

  if (hayDatoDolar(gasto.montoUsd, gasto.cotizacion)) {
    ({ montoUsd, cotizacion, monto } = calcularMontoEnPesos(
      gasto.montoUsd,
      gasto.cotizacion
    ));
  } else {
    monto = Number(gasto.monto);

    if (!Number.isFinite(monto) || monto <= 0) {
      throw new Error("El monto debe ser mayor a cero");
    }
  }

  // La columna es NUMERIC(14,2): hasta 999.999.999.999,99
  if (monto >= 1e12) {
    throw new Error(
      montoUsd === null
        ? "El monto es demasiado grande"
        : "El importe en pesos es demasiado grande"
    );
  }

  let cuotaActual = null;
let cuotasTotales = null;

const tieneCuotaActual =
  gasto.cuotaActual !== "" &&
  gasto.cuotaActual !== null &&
  gasto.cuotaActual !== undefined;

const tieneCuotasTotales =
  gasto.cuotasTotales !== "" &&
  gasto.cuotasTotales !== null &&
  gasto.cuotasTotales !== undefined;

if (tieneCuotaActual || tieneCuotasTotales) {
  cuotaActual = Number(gasto.cuotaActual);
  cuotasTotales = Number(gasto.cuotasTotales);

  if (
    !Number.isInteger(cuotaActual) ||
    !Number.isInteger(cuotasTotales) ||
    cuotaActual <= 0 ||
    cuotasTotales <= 0
  ) {
    throw new Error(
      "Las cuotas deben ser números enteros mayores a cero"
    );
  }

  if (cuotasTotales > MAX_CUOTAS) {
    throw new Error(
      `Las cuotas no pueden superar ${MAX_CUOTAS}`
    );
  }

  if (cuotaActual > cuotasTotales) {
    throw new Error(
      "La cuota actual no puede ser mayor al total de cuotas"
    );
  }
}

  if (!gasto.fecha) {
    throw new Error("La fecha es obligatoria");
  }

  if (!fechaValida(gasto.fecha)) {
    throw new Error("La fecha es inválida");
  }

  let categoriaId = null;

  if (gasto.categoriaId) {
    categoriaId = Number(gasto.categoriaId);

    if (
      !Number.isInteger(categoriaId) ||
      categoriaId <= 0
    ) {
      throw new Error("La categoría es inválida");
    }
  }

const observaciones =
    typeof gasto.observaciones === "string"
      ? gasto.observaciones.trim()
      : "";

  if (observaciones.length > 1000) {
    throw new Error(
      "Las observaciones no pueden superar los 1000 caracteres"
    );
  }

return {
    ...(requiereId && { id }),

    fecha: gasto.fecha,
    descripcion,
    monto,
    montoUsd,
    cotizacion,
    categoriaId,

    cuotaActual,
    cuotasTotales,

    pagado: gasto.pagado === true,

    // Se repite todos los meses (no aplica a compras en cuotas).
    // null = no cambia.
    fijo:
      cuotaActual !== null || typeof gasto.fijo !== "boolean"
        ? null
        : gasto.fijo,

    // Plantilla a la que pertenece (ej. al reemplazarlo con el resumen)
    gastoFijoId:
      cuotaActual === null &&
      Number.isInteger(Number(gasto.gastoFijoId)) &&
      Number(gasto.gastoFijoId) > 0
        ? Number(gasto.gastoFijoId)
        : null,

    observaciones: observaciones || null,
  };
};

export const listarGastosMensuales = async (
  usuarioId,
  origenId,
  anio,
  mes
) => {
  const id = validarOrigenId(origenId);

  const periodo = validarPeriodo(anio, mes);

  // Al abrir el mes se cargan los gastos fijos que falten. Si falla,
  // se muestran igual los gastos.
  try {
    await generarFijos(
      usuarioId,
      periodo.anio,
      periodo.mes,
      id
    );
  } catch (error) {
    console.error(
      "No se pudieron cargar los gastos fijos:",
      error.message
    );
  }

  const gastos = await obtenerGastosMensuales(
    usuarioId,
    id,
    periodo.anio,
    periodo.mes
  );

  return gastos.map((gasto) => ({
    ...gasto,
    monto: Number(gasto.monto),
    monto_usd:
      gasto.monto_usd === null ? null : Number(gasto.monto_usd),
    cotizacion:
      gasto.cotizacion === null ? null : Number(gasto.cotizacion),
  }));
};

// ids: gastos elegidos (si no viene, todos los del mes en cuotas).
// cantidad: cuántas cuotas siguientes cargar de cada uno (si no
// viene, todas las que faltan).
export const generarCuotasSiguientes = async (
  usuarioId,
  origenId,
  anio,
  mes,
  { ids = null, cantidad = null, personaId = null } = {}
) => {
  const id = validarOrigenId(origenId);

  const periodo = validarPeriodo(anio, mes);

  let idsGastos = null;

  if (ids !== null && ids !== undefined) {
    if (!Array.isArray(ids)) {
      throw new Error("Los gastos elegidos son inválidos");
    }

    idsGastos = ids.map((gastoId) => {
      const numero = Number(gastoId);

      if (!Number.isInteger(numero) || numero <= 0) {
        throw new Error("Existe un ID de gasto inválido");
      }

      return numero;
    });

    if (idsGastos.length === 0) {
      throw new Error("Elegí al menos un gasto en cuotas");
    }
  }

  let cantidadCuotas = null;

  if (
    cantidad !== null &&
    cantidad !== undefined &&
    cantidad !== ""
  ) {
    cantidadCuotas = Number(cantidad);

    if (
      !Number.isInteger(cantidadCuotas) ||
      cantidadCuotas <= 0 ||
      cantidadCuotas > MAX_CUOTAS
    ) {
      throw new Error(
        "La cantidad de cuotas a cargar es inválida"
      );
    }
  }

  return await cargarCuotasSiguientes(
    usuarioId,
    id,
    periodo.anio,
    periodo.mes,
    { ids: idsGastos, cantidad: cantidadCuotas, personaId }
  );
};

export const listarCategoriasSugeridas = async (usuarioId) =>
  await obtenerCategoriasSugeridas(usuarioId);

export const consultarVencimiento = async (
  usuarioId,
  origenId,
  anio,
  mes
) => {
  const id = validarOrigenId(origenId);

  const periodo = validarPeriodo(anio, mes);

  return await obtenerVencimiento(
    usuarioId,
    id,
    periodo.anio,
    periodo.mes
  );
};

// { anio, mes, fecha }: fecha "AAAA-MM-DD" o null para borrarla.
const normalizarVencimiento = (vencimiento) => {
  if (!vencimiento) return null;

  const periodo = validarPeriodo(
    vencimiento.anio,
    vencimiento.mes
  );

  const fecha = vencimiento.fecha || null;

  if (fecha !== null && !fechaValida(fecha)) {
    throw new Error("La fecha de vencimiento es inválida");
  }

  return { ...periodo, fecha };
};

export const guardarCambios = async (
  usuarioId,
  origenId,
  cambios,
  personaId = null
) => {
  const id = validarOrigenId(origenId);

  const { crear, actualizar, eliminar } = normalizarLote(
    cambios,
    normalizarGasto
  );

  return await guardarCambiosGastos(
    usuarioId,
    id, {
    crear,
    actualizar,
    eliminar,
    vencimiento: normalizarVencimiento(
      cambios.vencimiento
    ),
  },
  personaId);
};

export const consultarCotizacionSugerida = async (usuarioId) =>
  await obtenerCotizacionSugerida(usuarioId);
