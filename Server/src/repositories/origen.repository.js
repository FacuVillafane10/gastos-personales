import pool from "../database/db.js";
import {
  crearOReactivar,
  validarNombreLibre,
} from "./catalogo.helper.js";

export const obtenerOrigenes = async (
  usuarioId
) => {
  const { rows } = await pool.query(
    `
      SELECT
        id,
        nombre,
        activo,
        es_tarjeta AS "esTarjeta",
        creado_en
      FROM origenes_gasto
      WHERE activo = TRUE
        AND usuario_id = $1
      ORDER BY nombre
    `,
    [usuarioId]
  );

  return rows;
};

export const obtenerOrigenPorId = async (
  usuarioId,
  id
) => {
  const { rows } = await pool.query(
    `
      SELECT
        id,
        nombre,
        activo,
        es_tarjeta AS "esTarjeta",
        creado_en
      FROM origenes_gasto
      WHERE id = $1
        AND usuario_id = $2
    `,
    [
      id,
      usuarioId,
    ]
  );

  return rows[0] || null;
};

// esTarjeta: true/false para marcarlo, undefined para no tocarlo (al
// recuperar un origen eliminado conserva lo que tenía).
export const crearOrigen = async (
  usuarioId,
  nombre,
  esTarjeta
) => {
  const origen = await crearOReactivar(
    "origenes_gasto",
    usuarioId,
    nombre
  );

  const { rows } = await pool.query(
    `
      UPDATE origenes_gasto
      SET es_tarjeta = COALESCE($3, es_tarjeta)
      WHERE id = $1
        AND usuario_id = $2
      RETURNING
        id,
        nombre,
        activo,
        es_tarjeta AS "esTarjeta",
        creado_en
    `,
    [
      origen.id,
      usuarioId,
      esTarjeta ?? null,
    ]
  );

  return rows[0] || origen;
};

// Cambia el nombre, el tilde de tarjeta o ambos. Lo que viene
// undefined queda como estaba.
export const actualizarOrigen = async (
  usuarioId,
  id,
  { nombre, esTarjeta }
) => {
  if (nombre !== undefined) {
    await validarNombreLibre(
      "origenes_gasto",
      usuarioId,
      id,
      nombre
    );
  }

  const { rows } = await pool.query(
    `
      UPDATE origenes_gasto
      SET nombre = COALESCE($1, nombre),
          es_tarjeta = COALESCE($2, es_tarjeta)
      WHERE id = $3
        AND usuario_id = $4
      RETURNING
        id,
        nombre,
        activo,
        es_tarjeta AS "esTarjeta",
        creado_en
    `,
    [
      nombre ?? null,
      esTarjeta ?? null,
      id,
      usuarioId,
    ]
  );

  return rows[0] || null;
};

export const desactivarOrigen = async (
  usuarioId,
  id
) => {
  const { rows } = await pool.query(
    `
      UPDATE origenes_gasto
      SET activo = FALSE
      WHERE id = $1
        AND usuario_id = $2
      RETURNING
        id,
        nombre,
        activo
    `,
    [
      id,
      usuarioId,
    ]
  );

  return rows[0] || null;
};