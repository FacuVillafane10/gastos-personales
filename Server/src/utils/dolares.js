// Un gasto en dólares guarda el importe en USD y la cotización usada
// (pesos por dólar); su importe en pesos (monto) se calcula acá, así
// todos los totales, gráficos y presupuestos siguen sumando pesos.
// Se calcula con enteros (centavos × diezmilésimas) para no arrastrar
// errores de coma flotante.

export const MAX_USD = 1e7;
export const MAX_COTIZACION = 1e5;

// "" / null / undefined = no se cargó
const vacio = (valor) =>
  valor === "" || valor === null || valor === undefined;

export const hayDatoDolar = (montoUsd, cotizacion) =>
  !vacio(montoUsd) || !vacio(cotizacion);

// Devuelve { montoUsd, cotizacion, monto } con USD a 2 decimales,
// cotización a 4 y el monto en pesos redondeado al centavo.
export const calcularMontoEnPesos = (montoUsd, cotizacion) => {
  const usd = Number(montoUsd);

  const cot = Number(cotizacion);

  if (vacio(montoUsd) || !Number.isFinite(usd) || usd <= 0) {
    throw new Error("El importe en dólares debe ser mayor a cero");
  }

  if (vacio(cotizacion) || !Number.isFinite(cot) || cot <= 0) {
    throw new Error("La cotización debe ser mayor a cero");
  }

  if (usd > MAX_USD) {
    throw new Error("El importe en dólares es demasiado grande");
  }

  if (cot > MAX_COTIZACION) {
    throw new Error("La cotización es demasiado grande");
  }

  const centavosUsd = BigInt(Math.round(usd * 100));

  const diezmilesimas = BigInt(Math.round(cot * 10000));

  // centavos de pesos = centavosUsd × cot; se redondea hacia arriba
  // en la mitad
  const centavosPesos =
    (centavosUsd * diezmilesimas + 5000n) / 10000n;

  return {
    montoUsd: Number(centavosUsd) / 100,
    cotizacion: Number(diezmilesimas) / 10000,
    monto: Number(centavosPesos) / 100,
  };
};
