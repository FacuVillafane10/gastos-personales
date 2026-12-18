// Formatea un importe en pesos (sin decimales) o dólares (hasta 2).
export const formatearMonto = (valor, moneda = "ARS") =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: moneda,
    maximumFractionDigits: moneda === "USD" ? 2 : 0,
  }).format(valor);


// Pesos de un gasto en dólares (USD × cotización), al centavo. Es la
// vista previa: el servidor calcula y guarda el valor definitivo.
export const calcularPesos = (montoUsd, cotizacion) => {
  const centavos = (valor) =>
    Math.round(Number((Number(valor) * 100).toFixed(6)));

  const usd = centavos(montoUsd);

  const cot = centavos(cotizacion);

  if (!(usd > 0) || !(cot > 0)) return 0;

  return Math.round((usd * cot) / 100) / 100;
};
