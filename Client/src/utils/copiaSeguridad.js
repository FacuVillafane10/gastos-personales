// Copia de seguridad completa (todas las tablas de la cuenta en un JSON
// que arma el servidor, ver Server/src/utils/copiaSeguridad.js).

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
  "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

const dosDigitos = (numero) => String(numero).padStart(2, "0");

// "copia-gastos-2026-12-25.json", con la fecha del dispositivo (no UTC).
export const nombreArchivoCopia = (fecha = new Date()) =>
  `copia-gastos-${fecha.getFullYear()}-${dosDigitos(
    fecha.getMonth() + 1
  )}-${dosDigitos(fecha.getDate())}.json`;

// "2026-03" → "marzo 2026"
export const nombreMes = (anioMes) => {
  const [anio, mes] = String(anioMes).split("-").map(Number);

  return `${MESES[mes - 1]} ${anio}`;
};

const cantidad = (numero, singular, plural) =>
  `${numero.toLocaleString("es-AR")} ${numero === 1 ? singular : plural}`;

// Aviso que se muestra después de bajar la copia.
export const textoCopiaBajada = (copia) => {
  const totales = copia?.totales || {};

  const gastos = totales.gastos || 0;
  const periodo = copia?.periodoGastos;

  let detalle = cantidad(gastos, "gasto", "gastos");

  if (periodo) {
    detalle +=
      periodo.desde === periodo.hasta
        ? ` de ${nombreMes(periodo.desde)}`
        : ` de ${nombreMes(periodo.desde)} a ${nombreMes(periodo.hasta)}`;
  }

  const otros = [
    totales.ingresos &&
      cantidad(totales.ingresos, "ingreso", "ingresos"),
    totales.ahorros &&
      cantidad(totales.ahorros, "movimiento de ahorro", "movimientos de ahorro"),
    totales.metasAhorro &&
      cantidad(totales.metasAhorro, "meta de ahorro", "metas de ahorro"),
    totales.gastosFijos &&
      cantidad(totales.gastosFijos, "gasto fijo", "gastos fijos"),
  ].filter(Boolean);

  if (otros.length > 0) {
    detalle += `, ${otros.join(", ")}`;
  }

  return `Se bajó la copia de seguridad: ${detalle}, con tus orígenes y categorías. Guardala fuera del celular (por ejemplo en Drive).`;
};

// Baja el archivo en el navegador.
export const descargarCopia = (copia, fecha = new Date()) => {
  const archivo = new Blob([JSON.stringify(copia, null, 2)], {
    type: "application/json",
  });

  const url = URL.createObjectURL(archivo);

  const enlace = document.createElement("a");

  enlace.href = url;
  enlace.download = nombreArchivoCopia(fecha);

  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();

  // Se libera después, para que el navegador llegue a usarlo.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
