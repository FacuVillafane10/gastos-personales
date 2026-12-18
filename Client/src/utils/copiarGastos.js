const normalizar = (texto) =>
  String(texto || "")
    .trim()
    .toLowerCase();

// A partir de los gastos de un mes de origen, arma las copias para
// el mes (anio, mes): mismo día del mes (ajustado al largo del mes)
// y cuotas avanzadas según los meses transcurridos. Las cuotas que
// ya terminaron se descartan.
export const generarCopias = ({
  gastosOrigen,
  anio,
  mes,
  anioOrigen,
  mesOrigen,
  idsCategoriasValidas,
}) => {
  const diferenciaMeses =
    anio * 12 +
    mes -
    (Number(anioOrigen) * 12 +
      Number(mesOrigen));

  const diasDelMes = new Date(
    anio,
    mes,
    0
  ).getDate();

  const copias = [];

  let cuotasFinalizadas = 0;

  for (const gasto of gastosOrigen) {
    let cuotaActual =
      gasto.cuota_actual ?? "";

    const cuotasTotales =
      gasto.cuotas_totales ?? "";

    if (
      cuotaActual !== "" &&
      cuotasTotales !== ""
    ) {
      cuotaActual =
        Number(cuotaActual) +
        diferenciaMeses;

      if (
        cuotaActual < 1 ||
        cuotaActual >
          Number(cuotasTotales)
      ) {
        cuotasFinalizadas++;

        continue;
      }
    }

    const diaOrigen = Number(
      String(gasto.fecha).slice(8, 10)
    );

    const dia = Math.min(
      diaOrigen || 1,
      diasDelMes
    );

    copias.push({
      fecha: `${anio}-${String(
        mes
      ).padStart(2, "0")}-${String(
        dia
      ).padStart(2, "0")}`,

      descripcion: gasto.descripcion,

      categoriaId:
        idsCategoriasValidas.has(
          gasto.categoria_id
        )
          ? gasto.categoria_id
          : null,

      cuotaActual,

      cuotasTotales,

      monto: Number(gasto.monto),

      enUsd: gasto.monto_usd != null,

      montoUsd:
        gasto.monto_usd != null ? Number(gasto.monto_usd) : "",

      cotizacion:
        gasto.cotizacion != null ? Number(gasto.cotizacion) : "",

      observaciones:
        gasto.observaciones || "",
    });
  }

  return { copias, cuotasFinalizadas };
};

// Empareja cada copia con un gasto ya existente de la misma
// descripción (uno a uno, en orden). Si hay pareja, la copia
// "pisa" al existente; si no, es un gasto nuevo.
export const emparejarPorDescripcion = (
  copias,
  existentes
) => {
  const usados = new Set();

  return copias.map((copia) => {
    const existente = existentes.find(
      (fila) =>
        !usados.has(fila.id) &&
        normalizar(fila.descripcion) ===
          normalizar(copia.descripcion)
    );

    if (existente) {
      usados.add(existente.id);
    }

    return {
      copia,
      existente: existente || null,
    };
  });
};

// Sirve para las filas de la grilla (cuotaActual) y para las que
// vienen del servidor (cuota_actual).
const cuotaDe = (fila) => ({
  actual: Number(fila.cuotaActual ?? fila.cuota_actual) || 0,
  totales:
    Number(fila.cuotasTotales ?? fila.cuotas_totales) || 0,
});

const mismoImporte = (a, b) =>
  Math.abs(Number(a) - Number(b)) < 0.005;

// Empareja las copias con lo que ya hay en el mes destino:
// - Una cuota (ej. 3/6) que ya está en el mes (mismo número y total, y
//   misma descripción o mismo importe) no se vuelve a traer: queda con
//   yaEsta = true para mostrarla y no copiarla. Así no se duplican las
//   cuotas que se cargaron solas o se importaron del resumen, aunque
//   tengan otro nombre.
// - Un gasto sin cuotas con la misma descripción que uno sin cuotas ya
//   cargado lo actualiza (existente); si no, es un gasto nuevo.
// Cada gasto existente se usa una sola vez.
export const emparejarCopias = (copias, existentes) => {
  const usados = new Set();

  const libres = (condicion) =>
    existentes.filter(
      (fila) => !usados.has(fila.id) && condicion(fila)
    );

  return copias.map((copia) => {
    const cuota = cuotaDe(copia);

    if (cuota.actual > 0) {
      const candidatos = libres((fila) => {
        const otra = cuotaDe(fila);

        return (
          otra.actual === cuota.actual &&
          otra.totales === cuota.totales
        );
      });

      const existente =
        candidatos.find(
          (fila) =>
            normalizar(fila.descripcion) ===
            normalizar(copia.descripcion)
        ) ||
        candidatos.find((fila) =>
          mismoImporte(fila.monto, copia.monto)
        );

      if (existente) {
        usados.add(existente.id);
      }

      return {
        copia,
        existente: existente || null,
        yaEsta: Boolean(existente),
      };
    }

    const existente = libres(
      (fila) =>
        cuotaDe(fila).actual === 0 &&
        normalizar(fila.descripcion) ===
          normalizar(copia.descripcion)
    )[0];

    if (existente) {
      usados.add(existente.id);
    }

    return {
      copia,
      existente: existente || null,
      yaEsta: false,
    };
  });
};
