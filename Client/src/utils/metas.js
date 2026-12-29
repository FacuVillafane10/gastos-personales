// Textos de las metas de ahorro. Los números (avance, cuánto falta,
// cuánto guardar por mes) los calcula el servidor.

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
  "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

export const nombreMes = (numero) => MESES[numero - 1];

// "2027-07-01" → "julio 2027"
export const textoMesObjetivo = (fecha) => {
  if (!fecha) return "";

  const [anio, mes] = fecha.split("-").map(Number);

  return `${MESES[mes - 1]} ${anio}`;
};

// "2027-07-01" → { anio: "2027", mes: "7" } (para los desplegables);
// sin fecha → vacíos.
export const partesMesObjetivo = (fecha) => {
  if (!fecha) return { anio: "", mes: "" };

  const [anio, mes] = fecha.split("-").map(Number);

  return { anio: String(anio), mes: String(mes) };
};

// Desplegables → "AAAA-MM" o "" (sin fecha). Hace falta mes y año.
export const armarMesObjetivo = (anio, mes) =>
  anio && mes ? `${anio}-${String(mes).padStart(2, "0")}` : "";

// Las líneas que van debajo de la barra de una meta.
// formatear(monto) da el importe en la moneda de la meta.
export const textosMeta = (meta, formatear) => {
  if (meta.estado === "cumplida") {
    return { principal: "¡Llegaste a la meta!", secundaria: "" };
  }

  const falta = formatear(meta.falta);

  if (meta.estado === "sin_fecha") {
    return {
      principal: `Faltan ${falta}`,
      secundaria: "Ponele un mes para ver cuánto guardar por mes",
    };
  }

  if (meta.estado === "vencida") {
    return {
      principal: `Faltan ${falta} y ${textoMesObjetivo(
        meta.fechaObjetivo
      )} ya pasó`,
      secundaria: "Editala para ponerle otra fecha",
    };
  }

  const principal =
    meta.mesesRestantes === 1
      ? `Guardá ${formatear(meta.porMes)} este mes para llegar`
      : `Guardá ${formatear(meta.porMes)} por mes hasta ${textoMesObjetivo(
          meta.fechaObjetivo
        )}`;

  const secundaria =
    meta.faltaEsteMes > 0
      ? meta.esteMes > 0
        ? `Este mes llevás ${formatear(meta.esteMes)}: te faltan ${formatear(
            meta.faltaEsteMes
          )}`
        : `Este mes te faltan ${formatear(meta.faltaEsteMes)}`
      : "Lo de este mes ya está";

  return { principal, secundaria };
};
