import pool from "../database/db.js";

// Los gastos que se borran no se pierden: se guardan acá 30 días y se
// pueden restaurar. Se guarda la fila completa (JSONB), así no hay que
// tocar las consultas de gastos, totales y gráficos.

export const DIAS_PAPELERA = 30;

const purgarVencidos = async (client, usuarioId) => {
  await client.query(
    `
      DELETE FROM papelera_gastos
      WHERE usuario_id = $1
        AND eliminado_en < NOW() - MAKE_INTERVAL(days => $2)
    `,
    [usuarioId, DIAS_PAPELERA]
  );
};

// Copia a la papelera los gastos que están por borrarse. Va dentro de
// la misma transacción que el DELETE: si uno falla, fallan los dos.
export const archivarGastos = async (
  client,
  usuarioId,
  origenId,
  ids,
  personaId = null
) => {
  await purgarVencidos(client, usuarioId);

  await client.query(
    `
      INSERT INTO papelera_gastos (
        usuario_id,
        gasto_id,
        datos,
        eliminado_por
      )
      SELECT g.usuario_id, g.id, TO_JSONB(g), $4
      FROM gastos g
      WHERE g.origen_id = $1
        AND g.usuario_id = $2
        AND g.id = ANY($3::INTEGER[])
    `,
    [origenId, usuarioId, ids, personaId]
  );
};

export const obtenerPapelera = async (usuarioId) => {
  await purgarVencidos(pool, usuarioId);

  const gastos = await pool.query(
    `
      SELECT
        p.id,
        p.datos->>'fecha' AS fecha,
        p.datos->>'descripcion' AS descripcion,
        p.datos->>'monto' AS monto,
        p.datos->>'monto_usd' AS monto_usd,
        p.datos->>'cuota_actual' AS cuota_actual,
        p.datos->>'cuotas_totales' AS cuotas_totales,
        o.nombre AS origen,
        o.activo AS origen_activo,
        p.eliminado_en,
        u.nombre AS eliminado_por_nombre
      FROM papelera_gastos p

      LEFT JOIN usuarios u
        ON u.id = p.eliminado_por

      LEFT JOIN origenes_gasto o
        ON o.id = (p.datos->>'origen_id')::INTEGER
        AND o.usuario_id = p.usuario_id

      WHERE p.usuario_id = $1

      ORDER BY p.eliminado_en DESC, p.id DESC
    `,
    [usuarioId]
  );

  const origenes = await pool.query(
    `
      SELECT id, nombre
      FROM origenes_gasto
      WHERE usuario_id = $1
        AND activo = FALSE
      ORDER BY nombre
    `,
    [usuarioId]
  );

  const categorias = await pool.query(
    `
      SELECT id, nombre
      FROM categorias
      WHERE usuario_id = $1
        AND activo = FALSE
      ORDER BY nombre
    `,
    [usuarioId]
  );

  return {
    diasPapelera: DIAS_PAPELERA,
    gastos: gastos.rows,
    origenes: origenes.rows,
    categorias: categorias.rows,
  };
};

export const restaurarGasto = async (usuarioId, id) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `
        SELECT
          p.id,
          o.nombre AS origen,
          o.activo AS origen_activo
        FROM papelera_gastos p

        LEFT JOIN origenes_gasto o
          ON o.id = (p.datos->>'origen_id')::INTEGER
          AND o.usuario_id = p.usuario_id

        WHERE p.id = $1
          AND p.usuario_id = $2

        FOR UPDATE OF p
      `,
      [id, usuarioId]
    );

    const item = rows[0];

    if (!item) {
      throw Object.assign(
        new Error("Ese gasto ya no está en la papelera"),
        { status: 404 }
      );
    }

    if (!item.origen_activo) {
      throw new Error(
        item.origen
          ? `El origen “${item.origen}” está eliminado: restauralo primero`
          : "El origen de este gasto ya no existe"
      );
    }

    // La categoría y el gasto fijo se vuelven a vincular solo si siguen
    // existiendo (un gasto fijo borrado se elimina de verdad).
    await client.query(
      `
        INSERT INTO gastos (
          id, usuario_id, origen_id, categoria_id, fecha,
          descripcion, monto, cuota_actual, cuotas_totales,
          pagado, observaciones, creado_en, actualizado_en,
          gasto_fijo_id, monto_usd, cotizacion,
          creado_por, actualizado_por
        )
        SELECT
          r.id, r.usuario_id, r.origen_id,
          (
            SELECT c.id FROM categorias c
            WHERE c.id = r.categoria_id
              AND c.usuario_id = r.usuario_id
          ),
          r.fecha, r.descripcion, r.monto, r.cuota_actual,
          r.cuotas_totales, r.pagado, r.observaciones,
          r.creado_en, r.actualizado_en,
          (
            SELECT f.id FROM gastos_fijos f
            WHERE f.id = r.gasto_fijo_id
              AND f.usuario_id = r.usuario_id
          ),
          r.monto_usd, r.cotizacion,
          (SELECT u.id FROM usuarios u WHERE u.id = r.creado_por),
          (SELECT u.id FROM usuarios u WHERE u.id = r.actualizado_por)
        FROM papelera_gastos p,
          JSONB_POPULATE_RECORD(NULL::gastos, p.datos) r
        WHERE p.id = $1
          AND p.usuario_id = $2
      `,
      [id, usuarioId]
    );

    await client.query(
      "DELETE FROM papelera_gastos WHERE id = $1",
      [id]
    );

    await client.query("COMMIT");

    return { id };
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  } finally {
    client.release();
  }
};

// Un origen eliminado solo queda desactivado (con sus gastos).
export const restaurarOrigen = async (usuarioId, id) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `
        SELECT id, nombre
        FROM origenes_gasto
        WHERE id = $1
          AND usuario_id = $2
          AND activo = FALSE
        FOR UPDATE
      `,
      [id, usuarioId]
    );

    if (!rows[0]) {
      throw Object.assign(
        new Error("Ese origen no está eliminado"),
        { status: 404 }
      );
    }

    const repetido = await client.query(
      `
        SELECT 1
        FROM origenes_gasto
        WHERE usuario_id = $1
          AND activo = TRUE
          AND LOWER(nombre) = LOWER($2)
      `,
      [usuarioId, rows[0].nombre]
    );

    if (repetido.rowCount > 0) {
      throw new Error(
        `Ya hay un origen activo llamado “${rows[0].nombre}”`
      );
    }

    await client.query(
      "UPDATE origenes_gasto SET activo = TRUE WHERE id = $1",
      [id]
    );

    await client.query("COMMIT");

    return { id, nombre: rows[0].nombre };
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  } finally {
    client.release();
  }
};


// Una categoría eliminada solo queda desactivada: sus gastos siguen
// apuntando a ella.
export const restaurarCategoria = async (usuarioId, id) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `
        SELECT id, nombre
        FROM categorias
        WHERE id = $1
          AND usuario_id = $2
          AND activo = FALSE
        FOR UPDATE
      `,
      [id, usuarioId]
    );

    if (!rows[0]) {
      throw Object.assign(
        new Error("Esa categoría no está eliminada"),
        { status: 404 }
      );
    }

    const repetida = await client.query(
      `
        SELECT 1
        FROM categorias
        WHERE usuario_id = $1
          AND activo = TRUE
          AND LOWER(nombre) = LOWER($2)
      `,
      [usuarioId, rows[0].nombre]
    );

    if (repetida.rowCount > 0) {
      throw new Error(
        `Ya hay una categoría activa llamada “${rows[0].nombre}”`
      );
    }

    await client.query(
      "UPDATE categorias SET activo = TRUE WHERE id = $1",
      [id]
    );

    await client.query("COMMIT");

    return { id, nombre: rows[0].nombre };
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  } finally {
    client.release();
  }
};
