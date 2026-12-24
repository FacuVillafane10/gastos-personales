import {
  obtenerEvolucionMensual,
  obtenerGastosEnCuotas,
  obtenerGastosParaSuscripciones,
  obtenerGastosPorCategoria,
  obtenerResumenMensual,
  obtenerTotalesTarjetas,
  obtenerTotalGastos,
} from "../repositories/resumen.repository.js";
import { obtenerTotalIngresos } from "../repositories/ingreso.repository.js";
import { obtenerTotalesAhorro } from "../repositories/ahorro.repository.js";
import { generarFijos } from "../repositories/gastoFijo.repository.js";
import { validarPeriodo } from "./validaciones.js";
import { armarEvolucion } from "../utils/evolucion.js";
import { armarComparativaTarjetas } from "../utils/comparativaTarjetas.js";
import { detectarSuscripciones } from "../utils/suscripciones.js";

// Cuántos meses muestra el gráfico de evolución (el pedido y los
// anteriores).
const MESES_EVOLUCION = 6;

// Cuántos meses se miran para detectar suscripciones (el pedido y los
// anteriores).
const MESES_SUSCRIPCIONES = 6;

const sumarMeses = (anio, mes, cantidad) => {
  const indice = anio * 12 + (mes - 1) + cantidad;

  return {
    anio: Math.floor(indice / 12),
    mes: (indice % 12) + 1,
  };
};

// Cuánto queda por pagar en cuotas después del mes consultado.
// Cada gasto del mes es una cuota: se asume que las restantes
// tienen el mismo importe.
const calcularCuotasPendientes = (
  filas,
  anio,
  mes
) => {
  const compras = filas
    .map((fila) => ({
      monto: Number(fila.monto),
      restantes:
        Number(fila.cuotas_totales) -
        Number(fila.cuota_actual),
    }))
    .filter(
      (compra) =>
        compra.restantes > 0 && compra.monto > 0
    );

  if (compras.length === 0) {
    return null;
  }

  const maxRestantes = Math.max(
    ...compras.map((compra) => compra.restantes)
  );

  const porMes = [];

  // Se devuelven los próximos 12 meses como máximo
  for (
    let k = 1;
    k <= Math.min(maxRestantes, 12);
    k++
  ) {
    porMes.push({
      ...sumarMeses(anio, mes, k),

      total: compras
        .filter((compra) => compra.restantes >= k)
        .reduce(
          (suma, compra) => suma + compra.monto,
          0
        ),
    });
  }

  return {
    total: compras.reduce(
      (suma, compra) =>
        suma + compra.monto * compra.restantes,
      0
    ),

    cantidadCuotas: compras.reduce(
      (suma, compra) => suma + compra.restantes,
      0
    ),

    cantidadCompras: compras.length,

    ultimoMes: sumarMeses(anio, mes, maxRestantes),

    porMes,
  };
};

export const generarResumenMensual = async (
  usuarioId,
  anio,
  mes
) => {
  const { anio: anioNumero, mes: mesNumero } =
    validarPeriodo(anio, mes);

  // Al abrir el mes se cargan los gastos fijos que falten. Si falla,
  // el resumen se muestra igual.
  try {
    await generarFijos(usuarioId, anioNumero, mesNumero);
  } catch (error) {
    console.error(
      "No se pudieron cargar los gastos fijos:",
      error.message
    );
  }

  const anterior = sumarMeses(anioNumero, mesNumero, -1);

  // Todas juntas: ninguna depende de otra (solo de los fijos de arriba)
  const [
    origenes,
    totalIngresos,
    categorias,
    totalAnterior,
    filasCuotas,
    totalesAhorro,
    filasTarjetas,
  ] = await Promise.all([
    obtenerResumenMensual(
      usuarioId,
      anioNumero,
      mesNumero
    ),

    obtenerTotalIngresos(
      usuarioId,
      anioNumero,
      mesNumero
    ),

    obtenerGastosPorCategoria(
      usuarioId,
      anioNumero,
      mesNumero
    ),

    obtenerTotalGastos(
      usuarioId,
      anterior.anio,
      anterior.mes
    ),

    obtenerGastosEnCuotas(
      usuarioId,
      anioNumero,
      mesNumero
    ),

    obtenerTotalesAhorro(
      usuarioId,
      anioNumero,
      mesNumero
    ),

    obtenerTotalesTarjetas(
      usuarioId,
      anioNumero,
      mesNumero
    ),
  ]);

  const origenesFormateados = origenes.map(
    (origen) => ({
      ...origen,
      total: Number(origen.total),
      pagado: Number(origen.pagado),
    })
  );

  const totalGeneral = origenesFormateados.reduce(
    (acumulador, origen) =>
      acumulador + origen.total,
    0
  );

  return {
    periodo: {
      anio: anioNumero,
      mes: mesNumero,
    },
    totalGeneral,
    totalPagado: origenesFormateados.reduce(
      (acumulador, origen) =>
        acumulador + origen.pagado,
      0
    ),
    totalIngresos,

    // Disponible del mes: lo ahorrado en pesos se aparta del balance
    // (un retiro lo devuelve). Los dólares no se convierten.
    // Las compras de dólares también restan los pesos pagados.
    balance:
      totalIngresos -
      totalGeneral -
      totalesAhorro.mes.ARS -
      totalesAhorro.pesosCompraMes,

    ahorros: {
      mes: totalesAhorro.mes,
      acumulado: totalesAhorro.acumulado,
      pesosCompraMes: totalesAhorro.pesosCompraMes,
    },

    origenes: origenesFormateados,

    categorias: categorias.map((categoria) => ({
      id: categoria.categoria_id,
      nombre: categoria.nombre || "Sin categoría",
      total: Number(categoria.total),
      presupuesto:
        categoria.presupuesto === null ||
        categoria.presupuesto === undefined
          ? null
          : Number(categoria.presupuesto),
    })),

    mesAnterior: {
      anio: anterior.anio,
      mes: anterior.mes,
      total: totalAnterior,
    },

    cuotasPendientes: calcularCuotasPendientes(
      filasCuotas,
      anioNumero,
      mesNumero
    ),

    // Gastos con tarjeta contra el mes anterior (null si no hay
    // orígenes marcados como tarjeta).
    tarjetas: armarComparativaTarjetas(
      filasTarjetas,
      anterior
    ),
  };
};

// Total de cada uno de los últimos meses hasta el pedido, con cuotas y
// gastos fijos separados del resto. Solo lee: no carga gastos fijos.
export const generarEvolucionMensual = async (
  usuarioId,
  anio,
  mes
) => {
  const { anio: anioNumero, mes: mesNumero } =
    validarPeriodo(anio, mes);

  const filas = await obtenerEvolucionMensual(
    usuarioId,
    anioNumero,
    mesNumero,
    MESES_EVOLUCION
  );

  return {
    periodo: {
      anio: anioNumero,
      mes: mesNumero,
    },
    meses: armarEvolucion(filas),
  };
};

// Cobros que se repiten igual todos los meses (ver el criterio en
// utils/suscripciones.js). Solo lee: no carga gastos fijos.
export const generarSuscripciones = async (
  usuarioId,
  anio,
  mes
) => {
  const { anio: anioNumero, mes: mesNumero } =
    validarPeriodo(anio, mes);

  const filas = await obtenerGastosParaSuscripciones(
    usuarioId,
    anioNumero,
    mesNumero,
    MESES_SUSCRIPCIONES
  );

  return {
    periodo: {
      anio: anioNumero,
      mes: mesNumero,
    },
    mesesRevisados: MESES_SUSCRIPCIONES,
    ...detectarSuscripciones(filas, {
      anio: anioNumero,
      mes: mesNumero,
    }),
  };
};
