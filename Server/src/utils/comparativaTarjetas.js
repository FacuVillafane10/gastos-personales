// Arma la comparación de los gastos con tarjeta contra el mes anterior,
// a partir de las filas de la consulta (una por origen marcado como
// tarjeta, con lo gastado en el mes y en el anterior).
// Devuelve null si no hay ningún origen marcado como tarjeta.

const redondear = (valor) => Math.round(valor * 100) / 100;

// Variación en % respecto del mes anterior. Si el mes anterior no tuvo
// gastos no hay contra qué comparar: null.
const calcularVariacion = (actual, anterior) =>
  anterior > 0
    ? redondear(((actual - anterior) / anterior) * 100)
    : null;

const comparar = (actual, anterior) => ({
  actual,
  anterior,
  diferencia: redondear(actual - anterior),
  variacion: calcularVariacion(actual, anterior),
});

export const armarComparativaTarjetas = (
  filas,
  mesAnterior
) => {
  if (!filas || filas.length === 0) {
    return null;
  }

  const origenes = filas.map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    ...comparar(
      Number(fila.actual) || 0,
      Number(fila.anterior) || 0
    ),
  }));

  const actual = redondear(
    origenes.reduce((suma, origen) => suma + origen.actual, 0)
  );

  const anterior = redondear(
    origenes.reduce((suma, origen) => suma + origen.anterior, 0)
  );

  return {
    mesAnterior: {
      anio: mesAnterior.anio,
      mes: mesAnterior.mes,
    },
    total: comparar(actual, anterior),
    origenes,
  };
};
