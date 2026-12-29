// Metas de ahorro: validación de lo que manda la pantalla y cálculo del
// avance (cuánto falta y cuánto guardar por mes para llegar a tiempo).

const MONEDAS = ["ARS", "USD"];

export const MAX_METAS = 50;

const ZONA_HORARIA = "America/Argentina/Buenos_Aires";

// Año y mes de hoy en Argentina (el servidor corre en UTC).
export const mesActualArgentina = (ahora = new Date()) => {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(ahora);

  const valor = (tipo) =>
    Number(partes.find((parte) => parte.type === tipo).value);

  return { anio: valor("year"), mes: valor("month") };
};

// "AAAA-MM-01" del mes dado.
export const primerDiaDelMes = ({ anio, mes }) =>
  `${anio}-${String(mes).padStart(2, "0")}-01`;

const importe = (valor, campo, { permitirCero = false } = {}) => {
  const numero = Number(valor);

  if (
    valor === "" ||
    valor === null ||
    valor === undefined ||
    !Number.isFinite(numero) ||
    (permitirCero ? numero < 0 : numero <= 0)
  ) {
    throw new Error(
      permitirCero
        ? `${campo} no puede ser negativo`
        : `${campo} debe ser mayor a cero`
    );
  }

  if (numero >= 1e12) {
    throw new Error(`${campo} es demasiado grande`);
  }

  // Al centavo, como lo guarda la base
  return Math.round(numero * 100) / 100;
};

// Mes objetivo: "AAAA-MM" (lo que da el campo de mes) o "AAAA-MM-DD".
// Se guarda como el día 1 de ese mes. Vacío = meta sin fecha.
const normalizarMesObjetivo = (valor) => {
  if (valor === null || valor === undefined || valor === "") {
    return null;
  }

  const coincidencia =
    typeof valor === "string" &&
    /^(\d{4})-(\d{2})(-\d{2})?$/.exec(valor);

  if (!coincidencia) {
    throw new Error("El mes de la meta es inválido");
  }

  const anio = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);

  if (anio < 2000 || anio > 2200 || mes < 1 || mes > 12) {
    throw new Error("El mes de la meta es inválido");
  }

  return primerDiaDelMes({ anio, mes });
};

export const normalizarMeta = (meta) => {
  if (!meta || typeof meta !== "object") {
    throw new Error("La meta es inválida");
  }

  const nombre =
    typeof meta.nombre === "string" ? meta.nombre.trim() : "";

  if (!nombre) {
    throw new Error("Poné un nombre para la meta");
  }

  if (nombre.length > 100) {
    throw new Error(
      "El nombre de la meta no puede superar los 100 caracteres"
    );
  }

  if (!MONEDAS.includes(meta.moneda)) {
    throw new Error("La moneda debe ser pesos o dólares");
  }

  const montoInicial =
    meta.montoInicial === "" ||
    meta.montoInicial === null ||
    meta.montoInicial === undefined
      ? 0
      : importe(meta.montoInicial, "Lo que ya tenés ahorrado", {
          permitirCero: true,
        });

  return {
    nombre,
    moneda: meta.moneda,
    montoObjetivo: importe(meta.montoObjetivo, "El objetivo"),
    montoInicial,
    fechaObjetivo: normalizarMesObjetivo(meta.fechaObjetivo),
  };
};

// Redondea hacia arriba: pesos sin centavos, dólares al centavo (así
// guardando "por mes" todos los meses se llega).
const redondearArriba = (valor, moneda) => {
  const factor = moneda === "USD" ? 100 : 1;

  return Math.ceil(valor * factor - 1e-9) / factor;
};

const redondear = (valor) => Math.round(valor * 100) / 100;

// meta: fila de la base (monto_objetivo, monto_inicial, fecha_objetivo
// "AAAA-MM-DD" o null, aportado = neto de los movimientos asignados,
// aportado_antes = lo mismo pero solo antes de este mes).
// hoy: { anio, mes }.
//
// Estados:
// - cumplida: lo ahorrado ya llega al objetivo
// - sin_fecha: no tiene mes objetivo (solo se muestra cuánto falta)
// - vencida: el mes objetivo ya pasó y no se llegó
// - en_curso: cuenta los meses que quedan, este incluido, y reparte lo
//   que faltaba al empezar este mes. faltaEsteMes descuenta lo que ya se
//   guardó este mes.
export const calcularAvanceMeta = (meta, hoy) => {
  const moneda = String(meta.moneda).trim();

  const objetivo = Number(meta.monto_objetivo);

  const inicial = Number(meta.monto_inicial) || 0;

  const avance = redondear(inicial + (Number(meta.aportado) || 0));

  const avanceAntes = redondear(
    inicial + (Number(meta.aportado_antes) || 0)
  );

  const falta = redondear(Math.max(objetivo - avance, 0));

  const porcentaje =
    objetivo > 0
      ? Math.min(Math.max((avance / objetivo) * 100, 0), 100)
      : 0;

  const resultado = {
    id: meta.id,
    nombre: meta.nombre,
    moneda,
    montoObjetivo: objetivo,
    montoInicial: inicial,
    fechaObjetivo: meta.fecha_objetivo || null,
    movimientos: Number(meta.movimientos) || 0,
    avance,
    falta,
    porcentaje: Math.round(porcentaje * 10) / 10,
    estado: "en_curso",
    mesesRestantes: null,
    porMes: null,
    esteMes: null,
    faltaEsteMes: null,
  };

  if (falta === 0) {
    return { ...resultado, estado: "cumplida" };
  }

  if (!resultado.fechaObjetivo) {
    return { ...resultado, estado: "sin_fecha" };
  }

  const [anioObjetivo, mesObjetivo] = resultado.fechaObjetivo
    .split("-")
    .map(Number);

  const mesesRestantes =
    anioObjetivo * 12 + mesObjetivo - (hoy.anio * 12 + hoy.mes) + 1;

  if (mesesRestantes < 1) {
    return { ...resultado, estado: "vencida" };
  }

  const porMes = redondearArriba(
    Math.max(objetivo - avanceAntes, 0) / mesesRestantes,
    moneda
  );

  const esteMes = redondear(avance - avanceAntes);

  return {
    ...resultado,
    mesesRestantes,
    porMes,
    esteMes,
    // Nunca más de lo que falta en total
    faltaEsteMes: redondear(
      Math.max(Math.min(porMes - esteMes, falta), 0)
    ),
  };
};
