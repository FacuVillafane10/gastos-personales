// Arma el CSV de los gastos de un mes para abrir en Excel en español:
// separador punto y coma, montos con coma decimal y BOM para que
// respete los acentos.

const SEPARADOR = ";";

const FIN_DE_LINEA = "\r\n";

const BOM = "\uFEFF";

const ENCABEZADOS = [
  "Fecha",
  "Descripción",
  "Categoría",
  "Origen",
  "Cuota",
  "Monto",
];

// Excel toma como fórmula lo que empieza con estos caracteres; se les
// antepone un apóstrofo para que quede como texto.
const INICIO_FORMULA = /^[=+\-@\t\r]/;

const textoSeguro = (valor) => {
  const texto = String(valor ?? "");

  return INICIO_FORMULA.test(texto) ? `'${texto}` : texto;
};

// Entre comillas si tiene separador, comillas o saltos de línea.
const celda = (valor) => {
  const texto = String(valor ?? "");

  return /[";\r\n]/.test(texto)
    ? `"${texto.replace(/"/g, '""')}"`
    : texto;
};

// "2026-11-04" → "04/11/2026"
export const fechaParaCsv = (fecha) => {
  const texto = String(fecha || "").slice(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return "";

  return `${texto.slice(8, 10)}/${texto.slice(5, 7)}/${texto.slice(0, 4)}`;
};

// 1234.5 → "1234,50" (sin separador de miles, Excel en español lo
// toma como número).
export const montoParaCsv = (monto) => {
  const numero = Number(monto);

  if (!Number.isFinite(numero)) return "";

  return numero.toFixed(2).replace(".", ",");
};

// "3 de 12": con barra ("3/12") Excel lo convierte en fecha.
export const cuotaParaCsv = (cuotaActual, cuotasTotales) => {
  const actual = Number(cuotaActual);

  const total = Number(cuotasTotales);

  if (
    cuotaActual === "" ||
    cuotaActual === null ||
    cuotaActual === undefined ||
    !Number.isInteger(actual) ||
    !Number.isInteger(total) ||
    actual <= 0 ||
    total <= 0
  ) {
    return "";
  }

  return `${actual} de ${total}`;
};

// gastos: como los tiene la pantalla de Movimientos
// ({ fecha, descripcion, categoriaId, cuotaActual, cuotasTotales, monto }).
// Si un gasto trae nombreOrigen, se usa ese en vez del general.
export const armarCsvGastos = ({
  gastos,
  categorias = [],
  nombreOrigen = "",
}) => {
  const nombresCategorias = new Map(
    categorias.map((categoria) => [
      Number(categoria.id),
      categoria.nombre,
    ])
  );

  const filas = gastos.map((gasto) => [
    fechaParaCsv(gasto.fecha),
    textoSeguro(String(gasto.descripcion || "").trim()),
    textoSeguro(
      gasto.categoriaId
        ? nombresCategorias.get(Number(gasto.categoriaId)) || ""
        : ""
    ),
    textoSeguro(gasto.nombreOrigen ?? nombreOrigen),
    cuotaParaCsv(gasto.cuotaActual, gasto.cuotasTotales),
    montoParaCsv(gasto.monto),
  ]);

  return (
    BOM +
    [ENCABEZADOS, ...filas]
      .map((fila) => fila.map(celda).join(SEPARADOR))
      .join(FIN_DE_LINEA) +
    FIN_DE_LINEA
  );
};

// Todo el mes, de todos los orígenes: grupos es
// [{ origen: { nombre }, gastos }] con los gastos tal como los
// devuelve la API (/gastos). Quedan ordenados por fecha; los del
// mismo día, en el orden de los orígenes.
export const armarCsvMesCompleto = ({ grupos, categorias = [] }) => {
  const gastos = grupos
    .flatMap(({ origen, gastos: gastosOrigen }) =>
      gastosOrigen.map((gasto) => ({
        fecha: String(gasto.fecha || "").slice(0, 10),
        descripcion: gasto.descripcion,
        categoriaId: gasto.categoria_id ?? null,
        cuotaActual: gasto.cuota_actual ?? "",
        cuotasTotales: gasto.cuotas_totales ?? "",
        monto: gasto.monto,
        nombreOrigen: origen?.nombre || "",
      }))
    )
    .map((gasto, indice) => ({ gasto, indice }))
    .sort(
      (a, b) =>
        a.gasto.fecha.localeCompare(b.gasto.fecha) ||
        a.indice - b.indice
    )
    .map(({ gasto }) => gasto);

  return {
    csv: armarCsvGastos({ gastos, categorias }),
    cantidad: gastos.length,
  };
};

// "gastos-visa-galicia-2026-12.csv"
export const nombreArchivoCsv = (nombreOrigen, anio, mes) => {
  const origen = String(nombreOrigen || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const periodo = `${anio}-${String(mes).padStart(2, "0")}`;

  return origen
    ? `gastos-${origen}-${periodo}.csv`
    : `gastos-${periodo}.csv`;
};

// Baja el texto como archivo en el navegador.
export const descargarCsv = (contenido, nombreArchivo) => {
  const archivo = new Blob([contenido], {
    type: "text/csv;charset=utf-8",
  });

  const url = URL.createObjectURL(archivo);

  const enlace = document.createElement("a");

  enlace.href = url;
  enlace.download = nombreArchivo;

  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();

  // Se libera después, para que el navegador llegue a usarlo.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
