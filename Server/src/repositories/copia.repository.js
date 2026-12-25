import pool from "../database/db.js";

import { TABLAS_COPIA } from "../utils/copiaSeguridad.js";

// Cada tabla se lee como JSON desde PostgreSQL (TO_JSONB): las fechas
// salen como "AAAA-MM-DD" (sin correrse por la zona horaria), los
// importes como números y entran todas las columnas, también las que
// se agreguen más adelante. usuario_id se saca porque es el de la
// cuenta (va una sola vez, arriba del archivo).
const ORDEN = {
  gastos: "t.fecha, t.id",
  ingresos: "t.fecha, t.id",
  ahorros: "t.fecha, t.id",
  vencimientos: "t.anio, t.mes, t.origen_id",
  papelera_gastos: "t.eliminado_en, t.id",
};

const sqlTabla = (tabla) => {
  // No tiene usuario_id: se filtra por el gasto fijo al que pertenece.
  if (tabla === "gastos_fijos_generados") {
    return `
      SELECT COALESCE(
        JSONB_AGG(
          TO_JSONB(t)
          ORDER BY t.gasto_fijo_id, t.anio, t.mes
        ),
        '[]'::JSONB
      ) AS filas
      FROM gastos_fijos_generados t
      JOIN gastos_fijos f
        ON f.id = t.gasto_fijo_id
      WHERE f.usuario_id = $1
    `;
  }

  return `
    SELECT COALESCE(
      JSONB_AGG(
        TO_JSONB(t) - 'usuario_id'
        ORDER BY ${ORDEN[tabla] || "t.id"}
      ),
      '[]'::JSONB
    ) AS filas
    FROM ${tabla} t
    WHERE t.usuario_id = $1
  `;
};

// Lee todos los datos de la cuenta en una sola transacción de solo
// lectura (REPEATABLE READ): la copia es una foto coherente aunque
// alguien de la familia esté cargando gastos en ese momento.
export const leerDatosDeCuenta = async (usuarioId) => {
  const client = await pool.connect();

  try {
    await client.query(
      "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"
    );

    const { rows: cuentas } = await client.query(
      "SELECT id, nombre FROM usuarios WHERE id = $1",
      [usuarioId]
    );

    const datos = {};

    for (const [clave, tabla] of TABLAS_COPIA) {
      const { rows } = await client.query(sqlTabla(tabla), [usuarioId]);

      datos[clave] = rows[0].filas;
    }

    await client.query("COMMIT");

    return { cuenta: cuentas[0] || null, datos };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});

    throw error;
  } finally {
    client.release();
  }
};

// Nombres de las personas que figuran como autoras (solo el nombre).
export const nombresDePersonas = async (ids) => {
  if (ids.length === 0) return [];

  const { rows } = await pool.query(
    `
      SELECT id, nombre
      FROM usuarios
      WHERE id = ANY($1::INTEGER[])
      ORDER BY id
    `,
    [ids]
  );

  return rows;
};
