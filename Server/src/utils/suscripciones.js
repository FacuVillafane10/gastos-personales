// Detecta suscripciones: cobros que se repiten todos los meses con el
// mismo nombre y un importe parecido (Netflix, Spotify, Google One...).
//
// Criterio (sobre los gastos de los últimos meses que trae la
// consulta, sin cuotas, sin gastos fijos y solo de orígenes activos):
//   1. Se agrupan por descripción normalizada: minúsculas, sin tildes,
//      sin signos y sin las palabras que tienen números (los resúmenes
//      suelen agregar un código distinto cada mes, ej. "SPOTIFY P1A2B3").
//   2. Un solo cobro por mes: si en algún mes hay dos o más con el mismo
//      nombre, no es una suscripción (es un comercio donde se compra
//      seguido, como el súper).
//   3. Aparece en al menos MESES_MINIMOS meses distintos.
//   4. Sigue activa: el último cobro es del mes consultado o del
//      anterior (el resumen de la tarjeta puede llegar un mes corrido).
//   5. Importe estable: de un cobro al siguiente no cambia más de
//      VARIACION_MAXIMA. Si los dos cobros son en dólares se comparan
//      los dólares (así la cotización no la descarta); si no, los pesos.
//
// El importe mensual de cada suscripción es el de su último cobro, en
// pesos; el anual es el mensual × 12.

export const MESES_MINIMOS = 3;

export const VARIACION_MAXIMA = 0.25;

export const normalizarDescripcion = (texto) =>
  String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((palabra) => palabra && !/\d/.test(palabra))
    .join(" ");

const indiceMes = (anio, mes) => Number(anio) * 12 + Number(mes) - 1;

const aNumero = (valor) =>
  valor === null || valor === undefined || valor === ""
    ? null
    : Number(valor);

const centavos = (valor) => Math.round(valor * 100) / 100;

// Cuánto cambió un cobro respecto del anterior (0 = igual, 0.25 = 25%)
const variacion = (anterior, actual) => {
  const usarDolares =
    anterior.montoUsd !== null && actual.montoUsd !== null;

  const a = usarDolares ? anterior.montoUsd : anterior.monto;
  const b = usarDolares ? actual.montoUsd : actual.monto;

  const mayor = Math.max(a, b);

  return mayor > 0 ? Math.abs(b - a) / mayor : 0;
};

// filas: { anio, mes, fecha, descripcion, monto, monto_usd, origen_id,
// origen } ordenadas por fecha. periodo: { anio, mes } consultado.
export const detectarSuscripciones = (filas, periodo) => {
  const mesConsultado = indiceMes(periodo.anio, periodo.mes);

  const grupos = new Map();

  for (const fila of filas) {
    const clave = normalizarDescripcion(fila.descripcion);

    const monto = Number(fila.monto);

    if (!clave || !(monto > 0)) continue;

    if (!grupos.has(clave)) grupos.set(clave, []);

    grupos.get(clave).push({
      indice: indiceMes(fila.anio, fila.mes),
      fecha: fila.fecha,
      descripcion: String(fila.descripcion).trim(),
      monto,
      montoUsd: aNumero(fila.monto_usd),
      origenId: fila.origen_id,
      origen: fila.origen,
    });
  }

  const suscripciones = [];

  for (const cobros of grupos.values()) {
    cobros.sort(
      (a, b) =>
        a.indice - b.indice || String(a.fecha).localeCompare(String(b.fecha))
    );

    const meses = new Set(cobros.map((cobro) => cobro.indice));

    // Más de un cobro en un mismo mes
    if (meses.size !== cobros.length) continue;

    if (meses.size < MESES_MINIMOS) continue;

    const ultimo = cobros[cobros.length - 1];

    if (ultimo.indice < mesConsultado - 1) continue;

    const estable = cobros.every(
      (cobro, i) =>
        i === 0 || variacion(cobros[i - 1], cobro) <= VARIACION_MAXIMA
    );

    if (!estable) continue;

    suscripciones.push({
      descripcion: ultimo.descripcion,
      origenId: ultimo.origenId,
      origen: ultimo.origen,
      montoMensual: ultimo.monto,
      montoUsd: ultimo.montoUsd,
      ultimoCobro: ultimo.fecha,
      meses: meses.size,
    });
  }

  suscripciones.sort(
    (a, b) =>
      b.montoMensual - a.montoMensual ||
      a.descripcion.localeCompare(b.descripcion, "es")
  );

  const totalMensual = centavos(
    suscripciones.reduce((suma, s) => suma + s.montoMensual, 0)
  );

  return {
    suscripciones,
    totalMensual,
    totalAnual: centavos(totalMensual * 12),
  };
};
