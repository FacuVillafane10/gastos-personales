import pool from "../database/db.js";

// Cuenta (titular) cuyos datos usa la persona: la familia que eligió,
// si sigue siendo miembro y el titular está activo; si no, la suya.
// null si la persona no existe o está desactivada.
export const cuentaDeUsuario = async (personaId) => {
  const { rows } = await pool.query(
    `
      SELECT
        CASE
          WHEN t.id IS NOT NULL THEN t.id
          ELSE u.id
        END AS cuenta_id,
        u.sesion_version
      FROM usuarios u
      LEFT JOIN miembros_familia m
        ON m.usuario_id = u.id
        AND m.cuenta_id = u.cuenta_activa
      LEFT JOIN usuarios t
        ON t.id = m.cuenta_id
        AND t.activo = TRUE
      WHERE u.id = $1
        AND u.activo = TRUE
    `,
    [personaId]
  );

  return rows[0]
    ? {
        cuentaId: rows[0].cuenta_id,
        sesionVersion: rows[0].sesion_version,
      }
    : null;
};

// Al ingresar con Google: la persona se suma a todas las familias que
// invitaron a su mail y pasa a usar la de la invitación más reciente.
// Sus datos propios siguen guardados en su cuenta.
export const aceptarInvitaciones = async (personaId, email) => {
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
          AND i.cuenta_id <> $2
        ORDER BY i.creado_en DESC, i.id DESC
        FOR UPDATE OF i
      `,
      [email, personaId]
    );

    let ultima = null;

    for (const invitacion of invitaciones) {
      const { rowCount } = await client.query(
        `
          INSERT INTO miembros_familia (usuario_id, cuenta_id)
          VALUES ($1, $2)
          ON CONFLICT (usuario_id, cuenta_id) DO NOTHING
        `,
        [personaId, invitacion.cuenta_id]
      );

      if (rowCount > 0 && ultima === null) {
        ultima = invitacion.cuenta_id;
      }
    }

    // Las aceptadas y las que la persona se mandó a sí misma
    await client.query(
      `
        DELETE FROM invitaciones_familia
        WHERE id = ANY($1::int[])
          OR (cuenta_id = $2 AND LOWER(email) = $3)
      `,
      [invitaciones.map((i) => i.id), personaId, email]
    );

    if (ultima !== null) {
      await client.query(
        "UPDATE usuarios SET cuenta_activa = $2 WHERE id = $1",
        [personaId, ultima]
      );
    }

    await client.query("COMMIT");

    return ultima !== null;
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  } finally {
    client.release();
  }
};

// Familias que la persona puede usar: la suya y aquellas donde es
// miembro (con titular activo).
export const familiasDe = async (personaId) => {
  const { rows } = await pool.query(
    `
      SELECT u.id AS cuenta_id, u.nombre AS titular, TRUE AS propia
      FROM usuarios u
      WHERE u.id = $1

      UNION ALL

      SELECT t.id, t.nombre, FALSE
      FROM miembros_familia m
      JOIN usuarios t
        ON t.id = m.cuenta_id
        AND t.activo = TRUE
      WHERE m.usuario_id = $1

      ORDER BY propia DESC, titular
    `,
    [personaId]
  );

  return rows;
};

// Cambia la familia en uso. Devuelve false si no es miembro.
export const elegirFamilia = async (personaId, cuentaId) => {
  const { rowCount } = await pool.query(
    `
      UPDATE usuarios u
      SET cuenta_activa = CASE WHEN $2 = u.id THEN NULL ELSE $2 END
      WHERE u.id = $1
        AND (
          $2 = u.id
          OR EXISTS (
            SELECT 1
            FROM miembros_familia m
            JOIN usuarios t
              ON t.id = m.cuenta_id
              AND t.activo = TRUE
            WHERE m.usuario_id = u.id
              AND m.cuenta_id = $2
          )
        )
    `,
    [personaId, cuentaId]
  );

  return rowCount > 0;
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

  if (rowCount > 0) {
    await pool.query(
      `
        UPDATE usuarios
        SET cuenta_activa = NULL
        WHERE id = $1
          AND cuenta_activa = $2
      `,
      [usuarioId, cuentaId]
    );
  }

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
