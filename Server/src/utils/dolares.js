// Un gasto en dólares guarda el importe en USD y la cotización usada
// (pesos por dólar); su importe en pesos (monto) se calcula acá, así
// todos los totales, gráficos y presupuestos siguen sumando pesos.
// El importe en USD y la cotización se redondean a 2 decimales ANTES
// de calcular, así lo que se ve (USD × cotización) es exactamente lo
// que se guarda. La cuenta es con enteros (centavos × centavos) para
// no arrastrar errores de coma flotante.

export const MAX_USD = 1e7;
export const MAX_COTIZACION = 1e5;

// "" / null / undefined = no se cargó
const vacio = (valor) =>
  valor === "" || valor === null || valor === undefined;

export const hayDatoDolar = (montoUsd, cotizacion) =>
  !vacio(montoUsd) || !vacio(cotizacion);

// Redondea a 2 decimales (la mitad sube) sin errores de coma flotante
// del tipo 1.005 → 1.00.
export const redondear2 = (valor) =>
  Math.round(Number((Number(valor) * 100).toFixed(6))) / 100;

// Devuelve { montoUsd, cotizacion, monto }: USD y cotización a 2
// decimales y el monto en pesos redondeado al centavo.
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

  const centavosUsd = BigInt(Math.round(redondear2(usd) * 100));

  const centavosCot = BigInt(Math.round(redondear2(cot) * 100));

  if (centavosUsd === 0n || centavosCot === 0n) {
    throw new Error(
      centavosUsd === 0n
        ? "El importe en dólares debe ser mayor a cero"
        : "La cotización debe ser mayor a cero"
    );
  }

  // centavos de pesos = centavosUsd × cotización; se redondea hacia
  // arriba en la mitad
  const centavosPesos =
    (centavosUsd * centavosCot + 50n) / 100n;

  return {
    montoUsd: Number(centavosUsd) / 100,
    cotizacion: Number(centavosCot) / 100,
    monto: Number(centavosPesos) / 100,
  };
};
