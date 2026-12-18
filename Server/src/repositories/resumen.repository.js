import pool from "../database/db.js";

export const obtenerResumenMensual = async (
  usuarioId,
  anio,
  mes
) => {
  const { rows } = await pool.query(
    `
      SELECT
        o.id,
        o.nombre,
        o.es_tarjeta AS "esTarjeta",
        COALESCE(SUM(g.monto), 0) AS total,
        COALESCE(
          SUM(g.monto) FILTER (WHERE g.pagado),
          0
        ) AS pagado,
        TO_CHAR(v.fecha, 'YYYY-MM-DD') AS vencimiento
      FROM origenes_gasto o

      LEFT JOIN gastos g
        ON g.origen_id = o.id
        AND g.usuario_id = $1
        AND g.fecha >= MAKE_DATE($2, $3, 1)
        AND g.fecha < MAKE_DATE($2, $3, 1) + INTERVAL '1 month'

      LEFT JOIN vencimientos v
        ON v.origen_id = o.id
        AND v.usuario_id = $1
        AND v.anio = $2
        AND v.mes = $3

      WHERE o.activo = TRUE
        AND o.usuario_id = $1

      GROUP BY
        o.id,
        o.nombre,
        o.es_tarjeta,
        v.fecha

      ORDER BY
        o.nombre
    `,
    [
      usuarioId,
      anio,
      mes,
    ]
  );

  return rows;
};

// Los gastos de orígenes desactivados no se cuentan (igual que el total).

export const obtenerGastosPorCategoria = async (
  usuarioId,
  anio,
  mes
) => {
  const { rows } = await pool.query(
    `
      SELECT
        c.id AS categoria_id,
        c.nombre,
        c.presupuesto,
        COALESCE(SUM(g.monto), 0) AS total
      FROM gastos g

      JOIN origenes_gasto o
        ON o.id = g.origen_id
        AND o.usuario_id = $1
        AND o.activo = TRUE

      LEFT JOIN categorias c
        ON c.id = g.categoria_id

      WHERE g.usuario_id = $1
        AND g.fecha >= MAKE_DATE($2, $3, 1)
        AND g.fecha < MAKE_DATE($2, $3, 1) + INTERVAL '1 month'

      GROUP BY
        c.id,
        c.nombre,
        c.presupuesto

      ORDER BY total DESC
    `,
    [usuarioId, anio, mes]
  );

  return rows;
};

export const obtenerTotalGastos = async (
  usuarioId,
  anio,
  mes
) => {
  const { rows } = await pool.query(
    `
      SELECT COALESCE(SUM(g.monto), 0) AS total
      FROM gastos g

      JOIN origenes_gasto o
        ON o.id = g.origen_id
        AND o.usuario_id = $1
        AND o.activo = TRUE

      WHERE g.usuario_id = $1
        AND g.fecha >= MAKE_DATE($2, $3, 1)
        AND g.fecha < MAKE_DATE($2, $3, 1) + INTERVAL '1 month'
    `,
    [usuarioId, anio, mes]
  );

  return Number(rows[0].total);
};

export const obtenerGastosEnCuotas = async (
  usuarioId,
  anio,
  mes
) => {
  const { rows } = await pool.query(
    `
      SELECT
        g.monto,
        g.cuota_actual,
        g.cuotas_totales
      FROM gastos g

      JOIN origenes_gasto o
        ON o.id = g.origen_id
        AND o.usuario_id = $1
        AND o.activo = TRUE

      WHERE g.usuario_id = $1
        AND g.cuota_actual IS NOT NULL
        AND g.cuotas_totales IS NOT NULL
        AND g.cuota_actual < g.cuotas_totales
        AND g.fecha >= MAKE_DATE($2, $3, 1)
        AND g.fecha < MAKE_DATE($2, $3, 1) + INTERVAL '1 month'
    `,
    [usuarioId, anio, mes]
  );

  return rows;
};

// Total gastado en cada uno de los últimos `meses` meses, terminando en
// el mes pedido. Separa cuotas, gastos fijos y el resto (un gasto en
// cuotas cuenta como cuota aunque venga de un fijo). Los meses sin
// gastos vienen en cero. Igual que el total del mes, no cuenta los
// orígenes desactivados.
export const obtenerEvolucionMensual = async (
  usuarioId,
  anio,
  mes,
  meses
) => {
  const { rows } = await pool.query(
    `
      WITH periodos AS (
        SELECT generate_series(
          MAKE_DATE($2, $3, 1) - ($4::INTEGER - 1) * INTERVAL '1 month',
          MAKE_DATE($2, $3, 1),
          INTERVAL '1 month'
        )::DATE AS inicio
      ),

      gastos_activos AS (
        SELECT
          g.fecha,
          g.monto,
          (
            g.cuota_actual IS NOT NULL
            AND g.cuotas_totales IS NOT NULL
          ) AS en_cuotas,
          g.gasto_fijo_id IS NOT NULL AS es_fijo
        FROM gastos g

        JOIN origenes_gasto o
          ON o.id = g.origen_id
          AND o.usuario_id = $1
          AND o.activo = TRUE

        WHERE g.usuario_id = $1
          AND g.fecha >= MAKE_DATE($2, $3, 1) - ($4::INTEGER - 1) * INTERVAL '1 month'
          AND g.fecha < MAKE_DATE($2, $3, 1) + INTERVAL '1 month'
      )

      SELECT
        EXTRACT(YEAR FROM p.inicio)::INTEGER AS anio,
        EXTRACT(MONTH FROM p.inicio)::INTEGER AS mes,

        COALESCE(
          SUM(ga.monto) FILTER (WHERE ga.en_cuotas),
          0
        ) AS cuotas,

        COALESCE(
          SUM(ga.monto) FILTER (
            WHERE NOT ga.en_cuotas AND ga.es_fijo
          ),
          0
        ) AS fijos,

        COALESCE(
          SUM(ga.monto) FILTER (
            WHERE NOT ga.en_cuotas AND NOT ga.es_fijo
          ),
          0
        ) AS otros
      FROM periodos p

      LEFT JOIN gastos_activos ga
        ON ga.fecha >= p.inicio
        AND ga.fecha < p.inicio + INTERVAL '1 month'

      GROUP BY p.inicio

      ORDER BY p.inicio
    `,
    [usuarioId, anio, mes, meses]
  );

  return rows;
};

// Lo gastado con cada origen marcado como tarjeta en el mes pedido y en
// el anterior. Solo orígenes activos (igual que el total del mes). Se
// toma el tilde como está hoy para los dos meses.
export const obtenerTotalesTarjetas = async (
  usuarioId,
  anio,
  mes
) => {
  const { rows } = await pool.query(
    `
      SELECT
        o.id,
        o.nombre,

        COALESCE(
          SUM(g.monto) FILTER (
            WHERE g.fecha >= MAKE_DATE($2, $3, 1)
          ),
          0
        ) AS actual,

        COALESCE(
          SUM(g.monto) FILTER (
            WHERE g.fecha < MAKE_DATE($2, $3, 1)
          ),
          0
        ) AS anterior
      FROM origenes_gasto o

      LEFT JOIN gastos g
        ON g.origen_id = o.id
        AND g.usuario_id = $1
        AND g.fecha >= MAKE_DATE($2, $3, 1) - INTERVAL '1 month'
        AND g.fecha < MAKE_DATE($2, $3, 1) + INTERVAL '1 month'

      WHERE o.activo = TRUE
        AND o.es_tarjeta = TRUE
        AND o.usuario_id = $1

      GROUP BY
        o.id,
        o.nombre

      ORDER BY
        o.nombre
    `,
    [usuarioId, anio, mes]
  );

  return rows;
};

// Gastos de los últimos `meses` meses (terminando en el pedido) que
// pueden ser una suscripción: sin cuotas, sin los que vienen de un gasto
// fijo (esos ya los cargó la persona como fijos) y solo de orígenes
// activos. El año y el mes salen de la base para no depender de la zona
// horaria.
export const obtenerGastosParaSuscripciones = async (
  usuarioId,
  anio,
  mes,
  meses
) => {
  const { rows } = await pool.query(
    `
      SELECT
        EXTRACT(YEAR FROM g.fecha)::INTEGER AS anio,
        EXTRACT(MONTH FROM g.fecha)::INTEGER AS mes,
        TO_CHAR(g.fecha, 'YYYY-MM-DD') AS fecha,
        g.descripcion,
        g.monto,
        g.monto_usd,
        o.id AS origen_id,
        o.nombre AS origen
      FROM gastos g

      JOIN origenes_gasto o
        ON o.id = g.origen_id
        AND o.usuario_id = $1
        AND o.activo = TRUE

      WHERE g.usuario_id = $1
        AND g.cuota_actual IS NULL
        AND g.cuotas_totales IS NULL
        AND g.gasto_fijo_id IS NULL
        AND g.monto > 0
        AND g.fecha >= MAKE_DATE($2, $3, 1) - ($4::INTEGER - 1) * INTERVAL '1 month'
        AND g.fecha < MAKE_DATE($2, $3, 1) + INTERVAL '1 month'

      ORDER BY g.fecha, g.id
    `,
    [usuarioId, anio, mes, meses]
  );

  return rows;
};
