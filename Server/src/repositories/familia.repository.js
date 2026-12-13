import pool from "../database/db.js";

// Cuenta (titular) cuyos datos usa la persona. null si la persona no
// existe o está desactivada.
export const cuentaDeUsuario = async (personaId) => {
  const { rows } = await pool.query(
    `
      SELECT COALESCE(m.cuenta_id, u.id) AS cuenta_id
      FROM usuarios u
      LEFT JOIN miembros_familia m
        ON m.usuario_id = u.id
      LEFT JOIN usuarios t
        ON t.id = m.cuenta_id
      WHERE u.id = $1
        AND u.activo = TRUE
        AND (m.cuenta_id IS NULL OR t.activo = TRUE)
    `,
    [personaId]
  );

  return rows[0] ? { cuentaId: rows[0].cuenta_id } : null;
};

// Al ingresar con Google: si el mail tiene una invitación, la persona
// pasa a esa familia (si tiene varias, la más reciente). No se mueve
// si ya está en otra familia o si es titular de una familia con
// miembros (perdería el acceso a esos datos). Sus datos propios, si tenía, quedan guardados y vuelve a
// verlos si sale de la familia.
export const aceptarInvitacion = async (personaId, email) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows: invitaciones } = await client.query(
      `
        SELECT i.id, i.cuenta_id
        FROM invitaciones_familia i
        JOIN usuarios t
          ON t.id = i.cuenta_id
          AND t.activo = TRUE
        WHERE LOWER(i.email) = $1
        ORDER BY i.creado_en DESC, i.id DESC
        LIMIT 1
        FOR UPDATE OF i
      `,
      [email]
    );

    const invitacion = invitaciones[0];

    if (!invitacion) {
      await client.query("COMMIT");

      return false;
    }

    if (invitacion.cuenta_id === personaId) {
      await client.query(
        "DELETE FROM invitaciones_familia WHERE id = $1",
        [invitacion.id]
      );

      await client.query("COMMIT");

      return false;
    }

    const { rows: [situacion] } = await client.query(
      `
        SELECT
          EXISTS (
            SELECT 1 FROM miembros_familia WHERE usuario_id = $1
          ) AS es_miembro,
          EXISTS (
            SELECT 1 FROM miembros_familia WHERE cuenta_id = $1
          ) AS tiene_miembros,
          EXISTS (
            SELECT 1 FROM miembros_familia WHERE usuario_id = $2
          ) AS titular_es_miembro
      `,
      [personaId, invitacion.cuenta_id]
    );

    if (
      situacion.es_miembro ||
      situacion.tiene_miembros ||
      situacion.titular_es_miembro
    ) {
      await client.query("COMMIT");

      return false;
    }

    await client.query(
      `
        INSERT INTO miembros_familia (usuario_id, cuenta_id)
        VALUES ($1, $2)
      `,
      [personaId, invitacion.cuenta_id]
    );

    await client.query(
      "DELETE FROM invitaciones_familia WHERE LOWER(email) = $1",
      [email]
    );

    await client.query("COMMIT");

    return true;
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  } finally {
    client.release();
  }
};

export const obtenerFamilia = async (cuentaId) => {
  const { rows: miembros } = await pool.query(
    `
      SELECT u.id, u.nombre, u.email, TRUE AS titular
      FROM usuarios u
      WHERE u.id = $1

      UNION ALL

      SELECT u.id, u.nombre, u.email, FALSE AS titular
      FROM miembros_familia m
      JOIN usuarios u
        ON u.id = m.usuario_id
      WHERE m.cuenta_id = $1

      ORDER BY titular DESC, nombre
    `,
    [cuentaId]
  );

  const { rows: invitaciones } = await pool.query(
    `
      SELECT id, email
      FROM invitaciones_familia
      WHERE cuenta_id = $1
      ORDER BY creado_en, id
    `,
    [cuentaId]
  );

  return { miembros, invitaciones };
};

export const crearInvitacion = async (cuentaId, email) => {
  const { rows } = await pool.query(
    `
      INSERT INTO invitaciones_familia (cuenta_id, email)
      VALUES ($1, $2)
      ON CONFLICT (cuenta_id, email) DO NOTHING
      RETURNING id, email
    `,
    [cuentaId, email]
  );

  return rows[0] || null;
};

export const borrarInvitacion = async (cuentaId, id) => {
  const { rowCount } = await pool.query(
    `
      DELETE FROM invitaciones_familia
      WHERE id = $1
        AND cuenta_id = $2
    `,
    [id, cuentaId]
  );

  return rowCount > 0;
};

export const quitarMiembro = async (cuentaId, usuarioId) => {
  const { rowCount } = await pool.query(
    `
      DELETE FROM miembros_familia
      WHERE usuario_id = $1
        AND cuenta_id = $2
    `,
    [usuarioId, cuentaId]
  );

  return rowCount > 0;
};

export const esMiembroDe = async (cuentaId, email) => {
  const { rows } = await pool.query(
    `
      SELECT 1
      FROM usuarios u
      LEFT JOIN miembros_familia m
        ON m.usuario_id = u.id
      WHERE LOWER(u.email) = $2
        AND (u.id = $1 OR m.cuenta_id = $1)
    `,
    [cuentaId, email]
  );

  return rows.length > 0;
};
