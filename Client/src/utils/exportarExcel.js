// Arma un archivo de Excel (.xlsx) con los gastos de un mes. Las fechas
// van como fecha real (dd/mm/aaaa), los montos como número con formato
// de pesos y los textos con sus acentos, así lo abren bien Excel,
// Google Sheets y LibreOffice sin importar el idioma del equipo.
//
// El .xlsx es un zip con archivos XML: el XML se arma acá y el zip lo
// hace fflate, que se carga recién al exportar.

export const ENCABEZADOS = [
  "Fecha",
  "Descripción",
  "Categoría",
  "Origen",
  "Cuota",
  "Monto",
  "Monto USD",
  "Cotización",
];

// Ancho de cada columna (en caracteres)
const ANCHOS = [12, 40, 20, 22, 10, 16, 14, 14];

const COLUMNAS = ["A", "B", "C", "D", "E", "F", "G", "H"];

// Estilos (índices de cellXfs en styles.xml)
const ESTILO_ENCABEZADO = 1;
const ESTILO_FECHA = 2;
const ESTILO_MONTO = 3;
const ESTILO_MONTO_USD = 4;

// "3 de 12" (sin cuotas o con datos inválidos, "")
export const textoCuota = (cuotaActual, cuotasTotales) => {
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

// "2026-12-04" (o con hora) → número de serie de Excel (días desde el
// 30/12/1899). Devuelve null si no es una fecha válida.
export const fechaASerial = (fecha) => {
  const texto = String(fecha || "").slice(0, 10);

  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);

  if (!partes) return null;

  const [anio, mes, dia] = partes.slice(1).map(Number);

  const utc = Date.UTC(anio, mes - 1, dia);

  const fechaArmada = new Date(utc);

  if (
    fechaArmada.getUTCFullYear() !== anio ||
    fechaArmada.getUTCMonth() !== mes - 1 ||
    fechaArmada.getUTCDate() !== dia
  ) {
    return null;
  }

  return (utc - Date.UTC(1899, 11, 30)) / 86400000;
};

const nombresDeCategorias = (categorias) =>
  new Map(
    categorias.map((categoria) => [
      Number(categoria.id),
      categoria.nombre,
    ])
  );

// Una fila por gasto: { fecha, descripcion, categoria, origen, cuota,
// monto } (+ montoUsd y cotizacion si es un gasto en dólares: el monto
// sigue siendo el importe en pesos). gastos: como los tiene la pantalla
// de Movimientos ({ fecha, descripcion, categoriaId, cuotaActual,
// cuotasTotales, monto, enUsd, montoUsd, cotizacion }); si un gasto
// trae nombreOrigen, se usa ese.
export const filasDeGastos = ({
  gastos,
  categorias = [],
  nombreOrigen = "",
}) => {
  const nombres = nombresDeCategorias(categorias);

  return gastos.map((gasto) => {
    const monto = Number(gasto.monto);

    return {
      fecha: String(gasto.fecha || "").slice(0, 10),
      descripcion: String(gasto.descripcion || "").trim(),
      categoria: gasto.categoriaId
        ? nombres.get(Number(gasto.categoriaId)) || ""
        : "",
      origen: gasto.nombreOrigen ?? nombreOrigen,
      cuota: textoCuota(gasto.cuotaActual, gasto.cuotasTotales),
      monto: Number.isFinite(monto) ? monto : null,
      ...(gasto.enUsd && Number(gasto.montoUsd) > 0
        ? {
            montoUsd: Number(gasto.montoUsd),
            cotizacion: Number(gasto.cotizacion) || null,
          }
        : {}),
    };
  });
};

// Todo el mes, de todos los orígenes: grupos es
// [{ origen: { nombre }, gastos }] con los gastos tal como los
// devuelve la API (/gastos). Quedan ordenados por fecha; los del
// mismo día, en el orden de los orígenes.
// Orden alfabético de orígenes, sin importar mayúsculas ni acentos.
const compararOrigenes = (a, b) =>
  a.localeCompare(b, "es", { sensitivity: "base" });

// Todos los orígenes del mes: agrupados por origen (orden alfabético)
// y, dentro de cada origen, por fecha.
export const filasMesCompleto = ({ grupos, categorias = [] }) => {
  const gastos = grupos
    .flatMap(({ origen, gastos: gastosOrigen }) =>
      gastosOrigen.map((gasto) => ({
        fecha: String(gasto.fecha || "").slice(0, 10),
        descripcion: gasto.descripcion,
        categoriaId: gasto.categoria_id ?? null,
        cuotaActual: gasto.cuota_actual ?? "",
        cuotasTotales: gasto.cuotas_totales ?? "",
        monto: gasto.monto,
        enUsd: gasto.monto_usd != null,
        montoUsd: gasto.monto_usd,
        cotizacion: gasto.cotizacion,
        nombreOrigen: origen?.nombre || "",
      }))
    )
    .map((gasto, indice) => ({ gasto, indice }))
    .sort(
      (a, b) =>
        compararOrigenes(
          a.gasto.nombreOrigen,
          b.gasto.nombreOrigen
        ) ||
        a.gasto.fecha.localeCompare(b.gasto.fecha) ||
        a.indice - b.indice
    )
    .map(({ gasto }) => gasto);

  return filasDeGastos({ gastos, categorias });
};

// ============================
// XML
// ============================

// Saca los caracteres que XML no admite (controles y mitades sueltas
// de emojis) y escapa los especiales.
const sinCaracteresInvalidos = (texto) => {
  let resultado = "";

  for (let i = 0; i < texto.length; i++) {
    const codigo = texto.charCodeAt(i);

    if (codigo >= 0xd800 && codigo <= 0xdbff) {
      const siguiente = texto.charCodeAt(i + 1);

      if (siguiente >= 0xdc00 && siguiente <= 0xdfff) {
        resultado += texto[i] + texto[i + 1];
        i++;
      }

      continue;
    }

    if (codigo >= 0xdc00 && codigo <= 0xdfff) continue;

    if (
      (codigo < 0x20 &&
        codigo !== 0x09 &&
        codigo !== 0x0a &&
        codigo !== 0x0d) ||
      codigo === 0xfffe ||
      codigo === 0xffff
    ) {
      continue;
    }

    resultado += texto[i];
  }

  return resultado;
};

export const escaparXml = (valor) =>
  sinCaracteresInvalidos(String(valor ?? ""))
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const celdaTexto = (referencia, texto, estilo) => {
  if (texto === "" || texto === null || texto === undefined) {
    return "";
  }

  const atributoEstilo = estilo ? ` s="${estilo}"` : "";

  return `<c r="${referencia}" t="inlineStr"${atributoEstilo}><is><t xml:space="preserve">${escaparXml(
    texto
  )}</t></is></c>`;
};

const celdaNumero = (referencia, numero, estilo) =>
  Number.isFinite(numero)
    ? `<c r="${referencia}" s="${estilo}"><v>${numero}</v></c>`
    : "";

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

const NS_MAIN =
  "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

const NS_REL =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

const NS_PKG_REL =
  "http://schemas.openxmlformats.org/package/2006/relationships";

export const armarHojaXml = (filas) => {
  const encabezado =
    `<row r="1">` +
    ENCABEZADOS.map((texto, indice) =>
      celdaTexto(`${COLUMNAS[indice]}1`, texto, ESTILO_ENCABEZADO)
    ).join("") +
    `</row>`;

  const cuerpo = filas
    .map((fila, indice) => {
      const r = indice + 2;

      return (
        `<row r="${r}">` +
        celdaNumero(`A${r}`, fechaASerial(fila.fecha), ESTILO_FECHA) +
        celdaTexto(`B${r}`, fila.descripcion) +
        celdaTexto(`C${r}`, fila.categoria) +
        celdaTexto(`D${r}`, fila.origen) +
        celdaTexto(`E${r}`, fila.cuota) +
        celdaNumero(`F${r}`, fila.monto, ESTILO_MONTO) +
        celdaNumero(`G${r}`, fila.montoUsd, ESTILO_MONTO_USD) +
        celdaNumero(`H${r}`, fila.cotizacion, ESTILO_MONTO) +
        `</row>`
      );
    })
    .join("");

  const columnas = ANCHOS.map(
    (ancho, indice) =>
      `<col min="${indice + 1}" max="${indice + 1}" width="${ancho}" customWidth="1"/>`
  ).join("");

  return (
    XML +
    `<worksheet xmlns="${NS_MAIN}">` +
    `<sheetViews><sheetView workbookViewId="0">` +
    `<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>` +
    `</sheetView></sheetViews>` +
    `<cols>${columnas}</cols>` +
    `<sheetData>${encabezado}${cuerpo}</sheetData>` +
    `</worksheet>`
  );
};

// Nombre de pestaña válido: sin []:*?/\ y hasta 31 caracteres.
export const nombreHojaValido = (nombre) =>
  String(nombre || "")
    .replace(/[[\]:*?/\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 31) || "Gastos";

const ESTILOS_XML =
  XML +
  `<styleSheet xmlns="${NS_MAIN}">` +
  `<numFmts count="3">` +
  `<numFmt numFmtId="164" formatCode="dd/mm/yyyy"/>` +
  `<numFmt numFmtId="165" formatCode="&quot;$&quot; #,##0.00"/>` +
  `<numFmt numFmtId="166" formatCode="&quot;US$&quot; #,##0.00"/>` +
  `</numFmts>` +
  `<fonts count="2">` +
  `<font><sz val="11"/><name val="Calibri"/></font>` +
  `<font><b/><sz val="11"/><name val="Calibri"/></font>` +
  `</fonts>` +
  `<fills count="2">` +
  `<fill><patternFill patternType="none"/></fill>` +
  `<fill><patternFill patternType="gray125"/></fill>` +
  `</fills>` +
  `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="5">` +
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
  `<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
  `<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `</cellXfs>` +
  `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
  `</styleSheet>`;

// Los archivos que van dentro del zip: { ruta: contenido XML }.
export const armarArchivosXlsx = ({ filas, nombreHoja }) => ({
  "[Content_Types].xml":
    XML +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    `</Types>`,

  "_rels/.rels":
    XML +
    `<Relationships xmlns="${NS_PKG_REL}">` +
    `<Relationship Id="rId1" Type="${NS_REL}/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`,

  "xl/workbook.xml":
    XML +
    `<workbook xmlns="${NS_MAIN}" xmlns:r="${NS_REL}">` +
    `<sheets><sheet name="${escaparXml(
      nombreHojaValido(nombreHoja)
    )}" sheetId="1" r:id="rId1"/></sheets>` +
    `</workbook>`,

  "xl/_rels/workbook.xml.rels":
    XML +
    `<Relationships xmlns="${NS_PKG_REL}">` +
    `<Relationship Id="rId1" Type="${NS_REL}/worksheet" Target="worksheets/sheet1.xml"/>` +
    `<Relationship Id="rId2" Type="${NS_REL}/styles" Target="styles.xml"/>` +
    `</Relationships>`,

  "xl/styles.xml": ESTILOS_XML,

  "xl/worksheets/sheet1.xml": armarHojaXml(filas),
});

// Arma el .xlsx como bytes (Uint8Array).
export const armarXlsx = async ({ filas, nombreHoja }) => {
  const { zipSync, strToU8 } = await import("fflate");

  const archivos = armarArchivosXlsx({ filas, nombreHoja });

  return zipSync(
    Object.fromEntries(
      Object.entries(archivos).map(([ruta, contenido]) => [
        ruta,
        strToU8(contenido),
      ])
    )
  );
};

// "gastos-visa-galicia-2026-12.xlsx" (sin origen: "gastos-2026-12.xlsx")
export const nombreArchivoExcel = (nombreOrigen, anio, mes) => {
  const origen = String(nombreOrigen || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const periodo = `${anio}-${String(mes).padStart(2, "0")}`;

  return origen
    ? `gastos-${origen}-${periodo}.xlsx`
    : `gastos-${periodo}.xlsx`;
};

// Arma el archivo y lo baja en el navegador.
export const descargarExcel = async ({
  filas,
  nombreHoja,
  nombreArchivo,
}) => {
  const bytes = await armarXlsx({ filas, nombreHoja });

  const archivo = new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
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
