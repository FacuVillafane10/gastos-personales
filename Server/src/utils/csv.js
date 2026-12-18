// CSV para abrir directo en Excel (configuración regional de Argentina):
// separador ";", importes con coma decimal y BOM UTF-8 para los acentos.

const SEPARADOR = ";";

// Excel interpreta como fórmula lo que empieza con = + - @ (o tab/CR):
// se antepone ' para que quede como texto.
const neutralizarFormula = (texto) =>
  /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;

export const celdaCsv = (valor, { texto = true } = {}) => {
  if (valor === null || valor === undefined) return "";

  let celda = String(valor);

  if (texto) celda = neutralizarFormula(celda);

  return /[";\r\n]/.test(celda)
    ? `"${celda.replace(/"/g, '""')}"`
    : celda;
};

// "1234.50" → "1234,50" (sin pasar por Number: no se pierde precisión)
export const importeCsv = (valor) =>
  valor === null || valor === undefined
    ? ""
    : String(valor).replace(".", ",");

// filas: arreglos de { valor, texto? } o de valores simples (texto)
export const armarCsv = (encabezados, filas) => {
  const lineas = [encabezados, ...filas].map((fila) =>
    fila
      .map((celda) =>
        celda !== null &&
        typeof celda === "object" &&
        "valor" in celda
          ? celdaCsv(celda.valor, celda)
          : celdaCsv(celda)
      )
      .join(SEPARADOR)
  );

  return `\uFEFF${lineas.join("\r\n")}\r\n`;
};
