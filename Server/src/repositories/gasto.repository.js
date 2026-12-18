import pool from "../database/db.js";
import { archivarGastos } from "./papelera.repository.js";
import {
  actualizarDesdeGasto,
  quitarFijo,
  vincularFijo,
} from "./gastoFijo.repository.js";

export const obtenerGastosMensuales = async (
  usuarioId,
  origenId,
  anio,
  mes
) => {
  const { rows } = await pool.query(
    `
      SELECT
        g.id,
        g.origen_id,
        g.usuario_id,
        g.fecha,
        g.descripcion,
        g.monto,
        g.categoria_id,
        c.nombre AS categoria,
        g.observaciones,
        g.cuota_actual,
        g.cuotas_totales,
        g.pagado,
        g.gasto_fijo_id,
        g.monto_usd,
        g.cotizacion
      FROM gastos g

      LEFT JOIN categorias c
        ON c.id = g.categoria_id

      WHERE g.origen_id = $1
        AND g.usuario_id = $2
        AND g.fecha >= MAKE_DATE($3, $4, 1)
        AND g.fecha < MAKE_DATE($3, $4, 1) + INTERVAL '1 month'

      ORDER BY
        g.fecha,
        g.id
    `,
    [
      origenId,
      usuarioId,
      anio,
      mes,
    ]
  );

  return rows;
};

// Un gasto nuevo en cuotas (ej. 1/6) deja cargadas las cuotas que
// faltan (2/6 a 6/6) en los meses siguientes, mismo día del mes (si el
// mes es más corto, el último día). No se duplica una cuota que ya
// está en ese mes: mismo número y total de cuotas, y misma descripción
// o mismo importe (igual que al copiar de otro mes; así una cuota
// importada del resumen con el nombre del banco cuenta como cargada).
// Cada cuota que ya estaba sirve para un solo gasto. Con maxMeses se
// cargan solo las próximas N cuotas (null = todas las que faltan).
// Devuelve cuántas cuotas se crearon.
const crearCuotasFuturas = async (
  client,
  usuarioId,
  origenId,
  gastos,
  maxMeses = null
) => {
  let creadas = 0;

  // Cuotas (ya cargadas o recién creadas) que ya corresponden a un
  // gasto de este guardado.
  const usadas = new Set();

  for (const gasto of gastos) {
    if (
      !gasto.cuotaActual ||
      !gasto.cuotasTotales ||
      gasto.cuotaActual >= gasto.cuotasTotales
    ) {
      continue;
    }

    // Naranja X agrupa las cuotas 2/3 y 3/3 del Plan Z en una línea
    // "ZETA OCT/26". Esas cuotas ya se cargaron desde cada compra (1/3),
    // así que la línea agrupada no genera las siguientes.
    if (/^ZETA\s+[A-Z]{3}\/\d{2}$/i.test(gasto.descripcion.trim())) {
      continue;
    }

    for (
      let meses = 1;
      gasto.cuotaActual + meses <= gasto.cuotasTotales &&
      (maxMeses === null || meses <= maxMeses);
      meses++
    ) {
      const cuota = gasto.cuotaActual + meses;

      // Primero las de la misma descripción, después las del mismo
      // importe. Una del mismo importe pero con otro nombre no cuenta
      // si es la continuación de otra compra de este mes (ej. "Remera
      // 3/6" cuando en este mes está "Remera 2/6").
      const { rows: yaCargadas } = await client.query(
        `
          SELECT g.id
          FROM gastos g
          WHERE g.usuario_id = $1
            AND g.origen_id = $2
            AND g.cuota_actual = $4
            AND g.cuotas_totales = $5
            AND g.fecha >= DATE_TRUNC(
              'month',
              $7::DATE + MAKE_INTERVAL(months => $8)
            )
            AND g.fecha < DATE_TRUNC(
              'month',
              $7::DATE + MAKE_INTERVAL(months => $8)
            ) + INTERVAL '1 month'
            AND (
              LOWER(TRIM(g.descripcion)) = LOWER(TRIM($3))
              OR (
                g.monto = $6
                AND NOT EXISTS (
                  SELECT 1
                  FROM gastos o
                  WHERE o.usuario_id = $1
                    AND o.origen_id = $2
                    AND LOWER(TRIM(o.descripcion)) =
                      LOWER(TRIM(g.descripcion))
                    AND o.cuota_actual = $4::INTEGER - $8::INTEGER
                    AND o.cuotas_totales = $5
                    AND o.fecha >= DATE_TRUNC('month', $7::DATE)
                    AND o.fecha <
                      DATE_TRUNC('month', $7::DATE) + INTERVAL '1 month'
                )
              )
            )
          ORDER BY
            (LOWER(TRIM(g.descripcion)) = LOWER(TRIM($3))) DESC,
            g.id
        `,
        [
          usuarioId,
          origenId,
          gasto.descripcion,
          cuota,
          gasto.cuotasTotales,
          gasto.monto,
          gasto.fecha,
          meses,
        ]
      );

      const libre = yaCargadas.find(
        (fila) => !usadas.has(fila.id)
      );

      if (libre) {
        usadas.add(libre.id);

        continue;
      }

      const { rows } = await client.query(
        `
          INSERT INTO gastos (
            usuario_id,
            origen_id,
            categoria_id,
            fecha,
            descripcion,
            monto,
            cuota_actual,
            cuotas_totales,
            pagado,
            observaciones,
            monto_usd,
            cotizacion
          )
          VALUES (
            $1,
            $2,
            $3,
            ($4::DATE + MAKE_INTERVAL(months => $5))::DATE,
            $6,
            $7,
            $8,
            $9,
            FALSE,
            $10,
            $11,
            $12
          )
          RETURNING id
        `,
        [
          usuarioId,
          origenId,
          gasto.categoriaId,
          gasto.fecha,
          meses,
          gasto.descripcion,
          gasto.monto,
          cuota,
          gasto.cuotasTotales,
          gasto.observaciones,
          gasto.montoUsd ?? null,
          gasto.cotizacion ?? null,
        ]
      );

      usadas.add(rows[0].id);

      creadas++;
    }
  }

  return creadas;
};

// Carga en los meses siguientes las cuotas que faltan de los gastos en
// cuotas del mes indicado (para gastos guardados antes de que existiera
// la carga automática). No duplica las que ya están.
// ids: solo esos gastos (null = todos los del mes en cuotas).
// cantidad: solo las próximas N cuotas de cada uno (null = todas).
export const cargarCuotasSiguientes = async (
  usuarioId,
  origenId,
  anio,
  mes,
  { ids = null, cantidad = null } = {}
) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const origen = await client.query(
      `
        SELECT 1
        FROM origenes_gasto
        WHERE id = $1
          AND usuario_id = $2
      `,
      [origenId, usuarioId]
    );

    if (origen.rowCount === 0) {
      throw new Error("Origen no encontrado");
    }

    const { rows } = await client.query(
      `
        SELECT
          TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha,
          descripcion,
          monto,
          categoria_id,
          cuota_actual,
          cuotas_totales,
          observaciones,
          monto_usd,
          cotizacion
        FROM gastos
        WHERE origen_id = $1
          AND usuario_id = $2
          AND cuota_actual < cuotas_totales
          AND fecha >= MAKE_DATE($3, $4, 1)
          AND fecha < MAKE_DATE($3, $4, 1) + INTERVAL '1 month'
          AND ($5::INTEGER[] IS NULL OR id = ANY($5::INTEGER[]))
        ORDER BY fecha, id
      `,
      [origenId, usuarioId, anio, mes, ids]
    );

    const creadas = await crearCuotasFuturas(
      client,
      usuarioId,
      origenId,
      rows.map((fila) => ({
        fecha: fila.fecha,
        descripcion: fila.descripcion,
        monto: Number(fila.monto),
        categoriaId: fila.categoria_id,
        cuotaActual: fila.cuota_actual,
        cuotasTotales: fila.cuotas_totales,
        observaciones: fila.observaciones,
        montoUsd:
          fila.monto_usd === null ? null : Number(fila.monto_usd),
        cotizacion:
          fila.cotizacion === null ? null : Number(fila.cotizacion),
      })),
      cantidad
    );

    await client.query("COMMIT");

    return {
      gastosEnCuotas: rows.length,
      cuotasFuturas: creadas,
    };
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  } finally {
    client.release();
  }
};

// Última categoría usada para cada descripción (sin distinguir
// mayúsculas), para sugerirla en gastos nuevos o importados.
export const obtenerCategoriasSugeridas = async (usuarioId) => {
  const { rows } = await pool.query(
    `
      SELECT DISTINCT ON (LOWER(TRIM(g.descripcion)))
        LOWER(TRIM(g.descripcion)) AS descripcion,
        g.categoria_id
      FROM gastos g
      JOIN categorias c
        ON c.id = g.categoria_id
        AND c.activo = TRUE
      WHERE g.usuario_id = $1
      ORDER BY
        LOWER(TRIM(g.descripcion)),
        g.fecha DESC,
        g.id DESC
    `,
    [usuarioId]
  );

  return Object.fromEntries(
    rows.map((fila) => [fila.descripcion, fila.categoria_id])
  );
};

export const obtenerVencimiento = async (
  usuarioId,
  origenId,
  anio,
  mes
) => {
  const { rows } = await pool.query(
    `
      SELECT TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha
      FROM vencimientos
      WHERE usuario_id = $1
        AND origen_id = $2
        AND anio = $3
        AND mes = $4
    `,
    [usuarioId, origenId, anio, mes]
  );

  return rows[0]?.fecha || null;
};

// Guarda (o borra, si la fecha es null) el vencimiento del mes.
const guardarVencimiento = async (
  client,
  usuarioId,
  origenId,
  { anio, mes, fecha }
) => {
  if (!fecha) {
    await client.query(
      `
        DELETE FROM vencimientos
        WHERE usuario_id = $1
          AND origen_id = $2
          AND anio = $3
          AND mes = $4
      `,
      [usuarioId, origenId, anio, mes]
    );

    return;
  }

  await client.query(
    `
      INSERT INTO vencimientos (usuario_id, origen_id, anio, mes, fecha)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (usuario_id, origen_id, anio, mes)
      DO UPDATE SET fecha = EXCLUDED.fecha
    `,
    [usuarioId, origenId, anio, mes, fecha]
  );
};

export const guardarCambiosGastos = async (
  usuarioId,
  origenId,
  cambios
) => {
  const client = await pool.connect();

  const {
    crear = [],
    actualizar = [],
    eliminar = [],
    vencimiento = null,
  } = cambios;

  try {
    await client.query("BEGIN");

    // El origen debe pertenecer al usuario
    const origen = await client.query(
      `
        SELECT 1
        FROM origenes_gasto
        WHERE id = $1
          AND usuario_id = $2
      `,
      [origenId, usuarioId]
    );

    if (origen.rowCount === 0) {
      throw new Error("Origen no encontrado");
    }

    // Las categorías deben pertenecer al usuario
    const categoriaIds = [
      ...new Set(
        [...crear, ...actualizar]
          .map((gasto) => gasto.categoriaId)
          .filter(Boolean)
      ),
    ];

    if (categoriaIds.length > 0) {
      const categorias = await client.query(
        `
          SELECT id
          FROM categorias
          WHERE usuario_id = $1
            AND id = ANY($2::INTEGER[])
        `,
        [usuarioId, categoriaIds]
      );

      if (categorias.rowCount !== categoriaIds.length) {
        throw new Error("La categoría es inválida");
      }
    }

    const creados = [];
    const actualizados = [];

    // ============================
    // CREAR
    // ============================

    for (const gasto of crear) {
      const { rows } = await client.query(
        `
          INSERT INTO gastos (
            usuario_id,
            origen_id,
            categoria_id,
            fecha,
            descripcion,
            monto,
            cuota_actual,
            cuotas_totales,
            pagado,
            observaciones,
            monto_usd,
            cotizacion
          )
          VALUES (
            $1,
            $2,
            $3,
            $4,
            $5,
            $6,
            $7,
            $8,
            $9,
            $10,
            $11,
            $12
          )

          RETURNING
            id,
            usuario_id,
            origen_id,
            categoria_id,
            fecha,
            descripcion,
            monto,
            cuota_actual,
            cuotas_totales,
            pagado,
            observaciones,
            monto_usd,
            cotizacion
        `,
        [
          usuarioId,
          origenId,
          gasto.categoriaId,
          gasto.fecha,
          gasto.descripcion,
          gasto.monto,
          gasto.cuotaActual,
          gasto.cuotasTotales,
          gasto.pagado,
          gasto.observaciones,
          gasto.montoUsd,
          gasto.cotizacion,
        ]
      );

      creados.push(rows[0]);

      // Gasto fijo: se vincula a su plantilla (o se crea una)
      if (gasto.fijo || gasto.gastoFijoId) {
        await vincularFijo(
          client,
          usuarioId,
          origenId,
          { ...gasto, id: rows[0].id },
          gasto.gastoFijoId
        );
      }
    }

    const cuotasFuturas = await crearCuotasFuturas(
      client,
      usuarioId,
      origenId,
      crear
    );

    // ============================
    // ACTUALIZAR
    // ============================

    for (const gasto of actualizar) {
      const { rows } = await client.query(
        `
          UPDATE gastos
          SET
            categoria_id = $1,
            fecha = $2,
            descripcion = $3,
            monto = $4,
            cuota_actual = $5,
            cuotas_totales = $6,
            pagado = $7,
            observaciones = $8,
            monto_usd = $12,
            cotizacion = $13,
            actualizado_en = CURRENT_TIMESTAMP

          WHERE id = $9
            AND origen_id = $10
            AND usuario_id = $11

          RETURNING
            id,
            usuario_id,
            origen_id,
            categoria_id,
            fecha,
            descripcion,
            monto,
            cuota_actual,
            cuotas_totales,
            pagado,
            observaciones,
            gasto_fijo_id
        `,
        [
          gasto.categoriaId,
          gasto.fecha,
          gasto.descripcion,
          gasto.monto,
          gasto.cuotaActual,
          gasto.cuotasTotales,
          gasto.pagado,
          gasto.observaciones,
          gasto.id,
          origenId,
          usuarioId,
          gasto.montoUsd,
          gasto.cotizacion,
        ]
      );

      if (!rows[0]) {
        throw new Error(
          `No se encontró el gasto ${gasto.id}`
        );
      }

      actualizados.push(rows[0]);

      // fijo: null = no cambia (clientes viejos no lo mandan)
      const vinculado = rows[0].gasto_fijo_id;

      if (gasto.fijo === true && !vinculado) {
        await vincularFijo(
          client,
          usuarioId,
          origenId,
          gasto
        );
      } else if (gasto.fijo === false && vinculado) {
        await quitarFijo(client, usuarioId, vinculado);
      } else if (vinculado) {
        await actualizarDesdeGasto(client, vinculado, gasto);
      }
    }

    // ============================
    // VENCIMIENTO DEL MES (si vino)
    // ============================

    if (vencimiento) {
      await guardarVencimiento(
        client,
        usuarioId,
        origenId,
        vencimiento
      );
    }

    // ============================
    // ELIMINAR
    // ============================

    let eliminados = 0;

    if (eliminar.length > 0) {
      // Antes de borrar se guardan en la papelera (30 días)
      await archivarGastos(
        client,
        usuarioId,
        origenId,
        eliminar
      );

      const result = await client.query(
        `
          DELETE FROM gastos
          WHERE origen_id = $1
            AND usuario_id = $2
            AND id = ANY($3::INTEGER[])
        `,
        [
          origenId,
          usuarioId,
          eliminar,
        ]
      );

      eliminados = result.rowCount;
    }

    // ============================
    // CONFIRMAR TRANSACCIÓN
    // ============================

    await client.query("COMMIT");

    return {
      creados,
      actualizados,
      eliminados,
      cuotasFuturas,
    };
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  } finally {
    client.release();
  }
};

// Todos los gastos del mes de los orígenes activos (para exportar).
// Las fechas salen ya formateadas para no depender de la zona horaria.
export const obtenerGastosParaExportar = async (
  usuarioId,
  anio,
  mes
) => {
  const { rows } = await pool.query(
    `
      SELECT
        TO_CHAR(g.fecha, 'DD/MM/YYYY') AS fecha,
        o.nombre AS origen,
        g.descripcion,
        c.nombre AS categoria,
        g.monto,
        g.monto_usd,
        g.cotizacion,
        g.cuota_actual,
        g.cuotas_totales,
        g.pagado,
        g.observaciones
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

      ORDER BY
        g.fecha,
        o.nombre,
        g.id
    `,
    [usuarioId, anio, mes]
  );

  return rows;
};


// Última cotización usada en un gasto en dólares (para sugerirla).
export const obtenerCotizacionSugerida = async (usuarioId) => {
  const { rows } = await pool.query(
    `
      SELECT cotizacion
      FROM gastos
      WHERE usuario_id = $1
        AND cotizacion IS NOT NULL
      ORDER BY fecha DESC, id DESC
      LIMIT 1
    `,
    [usuarioId]
  );

  return rows[0] ? Number(rows[0].cotizacion) : null;
};
