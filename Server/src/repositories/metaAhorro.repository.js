import pool from "../database/db.js";

import { MAX_METAS } from "../utils/metas.js";

// Neto de un movimiento asignado: depósitos y compras de dólares suman,
// retiros restan.
const NETO = "CASE WHEN a.tipo = 'retiro' THEN -a.monto ELSE a.monto END";

// Metas de la cuenta con lo aportado por sus movimientos, en total y
// antes del mes actual (inicioMes = "AAAA-MM-01").
export const obtenerMetas = async (usuarioId, inicioMes) => {
  const { rows } = await pool.query(
    `
      SELECT
        m.id,
        m.nombre,
        m.moneda,
        m.monto_objetivo,
        m.monto_inicial,
        TO_CHAR(m.fecha_objetivo, 'YYYY-MM-DD') AS fecha_objetivo,
        COALESCE(SUM(${NETO}), 0) AS aportado,
        COALESCE(SUM(
          CASE WHEN a.fecha < $2::DATE THEN ${NETO} ELSE 0 END
        ), 0) AS aportado_antes,
        COUNT(a.id) AS movimientos
      FROM metas_ahorro m
      LEFT JOIN ahorros a
        ON a.meta_id = m.id
        AND a.usuario_id = m.usuario_id
      WHERE m.usuario_id = $1
      GROUP BY m.id
      ORDER BY
        m.fecha_objetivo NULLS LAST,
        m.id
    `,
    [usuarioId, inicioMes]
  );

  return rows;
};

// Devuelve el id de la meta creada, o null si ya llegó al máximo.
export const crearMeta = async (usuarioId, meta) => {
  const { rows } = await pool.query(
    `
      INSERT INTO metas_ahorro (
        usuario_id,
        nombre,
        moneda,
        monto_objetivo,
        monto_inicial,
        fecha_objetivo
      )
      SELECT $1, $2, $3, $4, $5, $6
      WHERE (
        SELECT COUNT(*) FROM metas_ahorro WHERE usuario_id = $1
      ) < $7
      RETURNING id
    `,
    [
      usuarioId,
      meta.nombre,
      meta.moneda,
      meta.montoObjetivo,
      meta.montoInicial,
      meta.fechaObjetivo,
      MAX_METAS,
    ]
  );

  return rows[0]?.id ?? null;
};

// La moneda solo se puede cambiar si la meta no tiene movimientos
// asignados (serían de la otra moneda).
// Resultado: "ok", "no_existe" o "moneda_con_movimientos".
export const actualizarMeta = async (usuarioId, metaId, meta) => {
  const { rowCount } = await pool.query(
    `
      UPDATE metas_ahorro m
      SET
        nombre = $1,
        moneda = $2,
        monto_objetivo = $3,
        monto_inicial = $4,
        fecha_objetivo = $5,
        actualizado_en = CURRENT_TIMESTAMP
      WHERE m.id = $6
        AND m.usuario_id = $7
        AND (
          m.moneda = $2
          OR NOT EXISTS (
            SELECT 1 FROM ahorros a
            WHERE a.meta_id = m.id
              AND a.usuario_id = m.usuario_id
          )
        )
    `,
    [
      meta.nombre,
      meta.moneda,
      meta.montoObjetivo,
      meta.montoInicial,
      meta.fechaObjetivo,
      metaId,
      usuarioId,
    ]
  );

  if (rowCount > 0) return "ok";

  const { rows } = await pool.query(
    "SELECT 1 FROM metas_ahorro WHERE id = $1 AND usuario_id = $2",
    [metaId, usuarioId]
  );

  return rows.length > 0 ? "moneda_con_movimientos" : "no_existe";
};

// Los movimientos asignados quedan, sin meta. Devuelve si la borró.
export const eliminarMeta = async (usuarioId, metaId) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(
      `
        UPDATE ahorros
        SET meta_id = NULL
        WHERE meta_id = $1
          AND usuario_id = $2
      `,
      [metaId, usuarioId]
    );

    const { rowCount } = await client.query(
      "DELETE FROM metas_ahorro WHERE id = $1 AND usuario_id = $2",
      [metaId, usuarioId]
    );

    await client.query("COMMIT");

    return rowCount > 0;
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  } finally {
    client.release();
  }
};
