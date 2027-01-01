// Datos de las pruebas de aislamiento: cada cuenta tiene un poco de
// todo (orígenes, categorías, gastos, fijos, ingresos, ahorros, metas,
// reglas, papelera...) y cada texto lleva la marca de su dueño, así se
// nota enseguida si aparece en la respuesta de otra persona.

export const ANIO = 2026;
export const MES = 12;

const uno = async (pool, sql, parametros) =>
  (await pool.query(sql, parametros)).rows[0];

export const crearPersona = async (pool, nombre, email) =>
  (
    await uno(
      pool,
      `
        INSERT INTO usuarios (nombre, email, password_hash, activo, google_sub)
        VALUES ($1, $2, 'google', TRUE, $3)
        RETURNING id
      `,
      [nombre, email, `google-${email}`]
    )
  ).id;

// Carga un juego de datos en la cuenta `usuarioId`. `marca` va en cada
// texto (ej. "DATOS-ANA").
export const sembrarCuenta = async (pool, usuarioId, marca) => {
  const id = async (sql, parametros) =>
    (await uno(pool, sql, parametros)).id;

  const origen = await id(
    `INSERT INTO origenes_gasto (usuario_id, nombre, es_tarjeta)
     VALUES ($1, $2, TRUE) RETURNING id`,
    [usuarioId, `Tarjeta ${marca}`]
  );

  // Origen y categoría eliminados (quedan en la papelera)
  const origenBorrado = await id(
    `INSERT INTO origenes_gasto (usuario_id, nombre, activo)
     VALUES ($1, $2, FALSE) RETURNING id`,
    [usuarioId, `Origen viejo ${marca}`]
  );

  const categoria = await id(
    `INSERT INTO categorias (usuario_id, nombre, presupuesto)
     VALUES ($1, $2, 50000) RETURNING id`,
    [usuarioId, `Categoría ${marca}`]
  );

  const categoriaBorrada = await id(
    `INSERT INTO categorias (usuario_id, nombre, activo)
     VALUES ($1, $2, FALSE) RETURNING id`,
    [usuarioId, `Categoría vieja ${marca}`]
  );

  const insertarGasto = (descripcion, monto, extra = {}) =>
    id(
      `INSERT INTO gastos (
         usuario_id, origen_id, categoria_id, fecha, descripcion, monto,
         cuota_actual, cuotas_totales, gasto_fijo_id, cotizacion
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        usuarioId,
        origen,
        categoria,
        extra.fecha || `${ANIO}-${MES}-10`,
        descripcion,
        monto,
        extra.cuotaActual ?? null,
        extra.cuotasTotales ?? null,
        extra.gastoFijoId ?? null,
        extra.cotizacion ?? null,
      ]
    );

  // Mismo gasto el mes anterior: así aparece como suscripción
  await insertarGasto(`Suscripción ${marca}`, 4999, {
    fecha: `${ANIO}-${MES - 1}-03`,
  });
  await insertarGasto(`Suscripción ${marca}`, 4999, {
    fecha: `${ANIO}-${MES}-03`,
  });

  // Cotización distinta en cada cuenta (se sugiere al cargar en dólares)
  const cotizacion = 1000 + usuarioId * 11 + 0.5;

  const gasto = await insertarGasto(`Supermercado ${marca}`, 12345.67, {
    cotizacion,
  });

  const gastoEnCuotas = await insertarGasto(`Heladera ${marca}`, 30000, {
    cuotaActual: 1,
    cuotasTotales: 3,
  });

  const fijo = await id(
    `INSERT INTO gastos_fijos (
       usuario_id, origen_id, descripcion, monto, categoria_id, dia,
       desde_anio, desde_mes, referencia
     )
     VALUES ($1, $2, $3, 8000, $4, 5, $5, $6, $7)
     RETURNING id`,
    [usuarioId, origen, `Alquiler ${marca}`, categoria, ANIO, MES, `${ANIO}-${MES}-05`]
  );

  const gastoDelFijo = await insertarGasto(`Alquiler ${marca}`, 8000, {
    fecha: `${ANIO}-${MES}-05`,
    gastoFijoId: fijo,
  });

  await pool.query(
    `INSERT INTO gastos_fijos_generados (gasto_fijo_id, anio, mes)
     VALUES ($1, $2, $3)`,
    [fijo, ANIO, MES]
  );

  // Un gasto borrado: va a la papelera como lo hace la app
  const gastoBorrado = await insertarGasto(`Borrado ${marca}`, 777);

  const papelera = await id(
    `INSERT INTO papelera_gastos (usuario_id, gasto_id, datos)
     SELECT usuario_id, id, TO_JSONB(g) FROM gastos g WHERE id = $1
     RETURNING id`,
    [gastoBorrado]
  );

  await pool.query("DELETE FROM gastos WHERE id = $1", [gastoBorrado]);

  await pool.query(
    `INSERT INTO vencimientos (usuario_id, origen_id, anio, mes, fecha)
     VALUES ($1, $2, $3, $4, $5)`,
    [usuarioId, origen, ANIO, MES, `${ANIO}-${MES}-11`]
  );

  const ingreso = await id(
    `INSERT INTO ingresos (usuario_id, fecha, descripcion, monto)
     VALUES ($1, $2, $3, 500000) RETURNING id`,
    [usuarioId, `${ANIO}-${MES}-01`, `Sueldo ${marca}`]
  );

  const meta = await id(
    `INSERT INTO metas_ahorro (usuario_id, nombre, moneda, monto_objetivo)
     VALUES ($1, $2, 'ARS', 1000000) RETURNING id`,
    [usuarioId, `Vacaciones ${marca}`]
  );

  const ahorro = await id(
    `INSERT INTO ahorros (usuario_id, fecha, tipo, moneda, descripcion, monto, meta_id)
     VALUES ($1, $2, 'deposito', 'ARS', $3, 60000, $4) RETURNING id`,
    [usuarioId, `${ANIO}-${MES}-02`, `Plazo fijo ${marca}`, meta]
  );

  const regla = await id(
    `INSERT INTO reglas_descripcion (usuario_id, patron, nombre, categoria_id)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [usuarioId, `COMERCIO ${marca}`, `Comercio ${marca}`, categoria]
  );

  return {
    cotizacion,
    origen,
    origenBorrado,
    categoria,
    categoriaBorrada,
    gasto,
    gastoEnCuotas,
    gastoDelFijo,
    fijo,
    papelera,
    ingreso,
    meta,
    ahorro,
    regla,
  };
};

// Todo lo guardado de una cuenta (y su familia), ordenado, para
// comparar antes y después de un pedido.
export const fotoDeCuenta = async (pool, cuentaId) => {
  const filas = async (sql) =>
    (await pool.query(sql, [cuentaId])).rows;

  const foto = {
    usuario: await filas(
      `SELECT id, nombre, email, activo, cuenta_activa, sesion_version
       FROM usuarios WHERE id = $1`
    ),
  };

  for (const tabla of [
    "origenes_gasto",
    "categorias",
    "gastos",
    "gastos_fijos",
    "vencimientos",
    "ingresos",
    "ahorros",
    "metas_ahorro",
    "reglas_descripcion",
    "papelera_gastos",
  ]) {
    foto[tabla] = await filas(
      `SELECT * FROM ${tabla} WHERE usuario_id = $1 ORDER BY id`
    );
  }

  foto.gastos_fijos_generados = await filas(
    `SELECT gen.*
     FROM gastos_fijos_generados gen
     JOIN gastos_fijos f ON f.id = gen.gasto_fijo_id
     WHERE f.usuario_id = $1
     ORDER BY gen.gasto_fijo_id, gen.anio, gen.mes`
  );

  foto.miembros_familia = await filas(
    `SELECT usuario_id, cuenta_id FROM miembros_familia
     WHERE usuario_id = $1 OR cuenta_id = $1
     ORDER BY usuario_id, cuenta_id`
  );

  foto.invitaciones_familia = await filas(
    `SELECT id, cuenta_id, email FROM invitaciones_familia
     WHERE cuenta_id = $1 ORDER BY id`
  );

  return foto;
};

// Filas de una cuenta que apuntan a algo de OTRA cuenta (ej. un gasto
// de Beto con la categoría de Ana). Tiene que dar siempre vacío.
export const referenciasCruzadas = async (pool) => {
  const { rows } = await pool.query(`
    SELECT 'gastos.origen_id' AS columna, g.id
    FROM gastos g JOIN origenes_gasto o ON o.id = g.origen_id
    WHERE o.usuario_id <> g.usuario_id

    UNION ALL
    SELECT 'gastos.categoria_id', g.id
    FROM gastos g JOIN categorias c ON c.id = g.categoria_id
    WHERE c.usuario_id <> g.usuario_id

    UNION ALL
    SELECT 'gastos.gasto_fijo_id', g.id
    FROM gastos g JOIN gastos_fijos f ON f.id = g.gasto_fijo_id
    WHERE f.usuario_id <> g.usuario_id

    UNION ALL
    SELECT 'gastos_fijos.origen_id', f.id
    FROM gastos_fijos f JOIN origenes_gasto o ON o.id = f.origen_id
    WHERE o.usuario_id <> f.usuario_id

    UNION ALL
    SELECT 'gastos_fijos.categoria_id', f.id
    FROM gastos_fijos f JOIN categorias c ON c.id = f.categoria_id
    WHERE c.usuario_id <> f.usuario_id

    UNION ALL
    SELECT 'vencimientos.origen_id', v.id
    FROM vencimientos v JOIN origenes_gasto o ON o.id = v.origen_id
    WHERE o.usuario_id <> v.usuario_id

    UNION ALL
    SELECT 'reglas_descripcion.categoria_id', r.id
    FROM reglas_descripcion r JOIN categorias c ON c.id = r.categoria_id
    WHERE c.usuario_id <> r.usuario_id

    UNION ALL
    SELECT 'ahorros.meta_id', a.id
    FROM ahorros a JOIN metas_ahorro m ON m.id = a.meta_id
    WHERE m.usuario_id <> a.usuario_id

    UNION ALL
    SELECT 'papelera_gastos.datos', p.id
    FROM papelera_gastos p
    WHERE (p.datos->>'usuario_id')::INTEGER <> p.usuario_id
  `);

  return rows;
};
