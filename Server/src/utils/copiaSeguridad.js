// Copia de seguridad completa de una cuenta: todos los datos en un solo
// archivo JSON, para no depender solo de la base (Neon, plan gratis).
//
// Qué entra: los datos de la cuenta que la persona está usando, es decir
// lo mismo que ve en la app. En una familia compartida los datos están
// guardados con el id del titular, así que cualquier miembro baja la
// copia de esa familia; si está usando su propia cuenta, baja la suya.
//
// Qué no entra: email, contraseña, cuenta de Google, sesiones,
// invitaciones ni la lista de miembros de la familia. De las personas
// que cargaron, editaron o borraron gastos va solo el nombre (el mismo
// que ya se ve en la app).
//
// Formato: JSON porque guarda todo tal cual está en la base (ids,
// relaciones entre tablas, importes exactos, cuotas, dólares), se puede
// leer con cualquier editor y sirve para volver a cargar los datos.
// Para mirar un mes en una planilla ya está "Exportar a Excel".

export const VERSION_COPIA = 1;

// Clave en el archivo → tabla de la base. El orden es el del archivo.
export const TABLAS_COPIA = [
  ["categorias", "categorias"],
  ["origenes", "origenes_gasto"],
  ["gastos", "gastos"],
  ["gastosFijos", "gastos_fijos"],
  ["gastosFijosGenerados", "gastos_fijos_generados"],
  ["vencimientos", "vencimientos"],
  ["reglas", "reglas_descripcion"],
  ["ingresos", "ingresos"],
  // Antes que ahorros: cada movimiento puede apuntar a una meta (meta_id).
  ["metasAhorro", "metas_ahorro"],
  ["ahorros", "ahorros"],
  ["papelera", "papelera_gastos"],
];

// Ids de las personas que figuran como autoras en los gastos y en la
// papelera, sin repetir.
export const idsDePersonas = ({ gastos = [], papelera = [] }) => {
  const ids = new Set();

  for (const gasto of gastos) {
    if (gasto.creado_por) ids.add(gasto.creado_por);
    if (gasto.actualizado_por) ids.add(gasto.actualizado_por);
  }

  for (const borrado of papelera) {
    if (borrado.eliminado_por) ids.add(borrado.eliminado_por);
  }

  return [...ids].sort((a, b) => a - b);
};

// Primer y último mes con gastos ("AAAA-MM"), o null si no hay.
export const periodoDeGastos = (gastos = []) => {
  let desde = null;
  let hasta = null;

  for (const { fecha } of gastos) {
    if (typeof fecha !== "string") continue;

    const mes = fecha.slice(0, 7);

    if (!desde || mes < desde) desde = mes;
    if (!hasta || mes > hasta) hasta = mes;
  }

  return desde ? { desde, hasta } : null;
};

// Arma el contenido del archivo a partir de lo que leyó la base.
export const armarCopia = ({
  cuenta,
  personas = [],
  datos,
  generadaEn = new Date(),
}) => {
  const datosOrdenados = {};
  const totales = {};

  for (const [clave] of TABLAS_COPIA) {
    const filas = Array.isArray(datos?.[clave]) ? datos[clave] : [];

    datosOrdenados[clave] = filas;
    totales[clave] = filas.length;
  }

  return {
    app: "gastos-personales",
    tipo: "copia-de-seguridad",
    version: VERSION_COPIA,
    generadaEn: generadaEn.toISOString(),
    cuenta: {
      id: cuenta.id,
      nombre: cuenta.nombre,
    },
    periodoGastos: periodoDeGastos(datosOrdenados.gastos),
    totales,
    personas: personas.map(({ id, nombre }) => ({ id, nombre })),
    datos: datosOrdenados,
  };
};
