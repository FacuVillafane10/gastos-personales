import pool from "./db.js";

// Crea las tablas que se agregaron después de la versión inicial.
// Es idempotente: se puede ejecutar en cada arranque.

const claveUsuario = (conClaveForanea) =>
  conClaveForanea
    ? "REFERENCES usuarios(id) ON DELETE CASCADE"
    : "";

const claveOrigen = (conClaveForanea) =>
  conClaveForanea
    ? "REFERENCES origenes_gasto(id) ON DELETE CASCADE"
    : "";

const claveCategoria = (conClaveForanea) =>
  conClaveForanea
    ? "REFERENCES categorias(id) ON DELETE SET NULL"
    : "";

const TABLAS = [
  {
    // Fecha de vencimiento del resumen de un origen en un mes (ej. la
    // tarjeta vence el 11/11). Se toma del PDF o se carga a mano.
    nombre: "vencimientos",

    sql: (conClaveForanea) => `
      CREATE TABLE IF NOT EXISTS vencimientos (
        id         SERIAL PRIMARY KEY,
        usuario_id INTEGER NOT NULL ${claveUsuario(conClaveForanea)},
        origen_id  INTEGER NOT NULL ${claveOrigen(conClaveForanea)},
        anio       INTEGER NOT NULL,
        mes        INTEGER NOT NULL CHECK (mes BETWEEN 1 AND 12),
        fecha      DATE NOT NULL,
        UNIQUE (usuario_id, origen_id, anio, mes)
      );
    `,
  },

  {
    // Gastos que se repiten todos los meses (plantilla).
    nombre: "gastos_fijos",

    sql: (conClaveForanea) => `
      CREATE TABLE IF NOT EXISTS gastos_fijos (
        id           SERIAL PRIMARY KEY,
        usuario_id   INTEGER NOT NULL ${claveUsuario(conClaveForanea)},
        origen_id    INTEGER NOT NULL ${claveOrigen(conClaveForanea)},
        descripcion  VARCHAR(255) NOT NULL,
        monto        NUMERIC(14,2) NOT NULL,
        categoria_id INTEGER ${claveCategoria(conClaveForanea)},
        dia          SMALLINT NOT NULL CHECK (dia BETWEEN 1 AND 31),
        desde_anio   INTEGER NOT NULL,
        desde_mes    INTEGER NOT NULL CHECK (desde_mes BETWEEN 1 AND 12),
        activo       BOOLEAN NOT NULL DEFAULT TRUE,
        referencia   DATE,
        creado_en    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `,
  },

  {
    // Meses en los que ya se cargó cada fijo (aunque después se borre).
    nombre: "gastos_fijos_generados",

    sql: (conClaveForanea) => `
      CREATE TABLE IF NOT EXISTS gastos_fijos_generados (
        gasto_fijo_id INTEGER NOT NULL ${
          conClaveForanea
            ? "REFERENCES gastos_fijos(id) ON DELETE CASCADE"
            : ""
        },
        anio          INTEGER NOT NULL,
        mes           INTEGER NOT NULL,
        PRIMARY KEY (gasto_fijo_id, anio, mes)
      );
    `,
  },

  {
    // "Si la descripción del banco empieza con PATRON → nombre y
    // categoría" (se aplica al importar resúmenes).
    nombre: "reglas_descripcion",

    sql: (conClaveForanea) => `
      CREATE TABLE IF NOT EXISTS reglas_descripcion (
        id           SERIAL PRIMARY KEY,
        usuario_id   INTEGER NOT NULL ${claveUsuario(conClaveForanea)},
        patron       VARCHAR(100) NOT NULL,
        nombre       VARCHAR(255),
        categoria_id INTEGER ${claveCategoria(conClaveForanea)},
        creado_en    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (usuario_id, patron)
      );
    `,
  },

  {
    nombre: "ingresos",

    sql: (conClaveForanea) => `
      CREATE TABLE IF NOT EXISTS ingresos (
        id             SERIAL PRIMARY KEY,
        usuario_id     INTEGER NOT NULL ${claveUsuario(conClaveForanea)},
        fecha          DATE NOT NULL,
        descripcion    VARCHAR(255) NOT NULL,
        monto          NUMERIC(14,2) NOT NULL CHECK (monto > 0),
        observaciones  TEXT,
        creado_en      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        actualizado_en TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_ingresos_usuario_fecha
        ON ingresos(usuario_id, fecha);
    `,
  },

  {
    // Gastos borrados: se guardan 30 días para poder restaurarlos.
    nombre: "papelera_gastos",

    sql: (conClaveForanea) => `
      CREATE TABLE IF NOT EXISTS papelera_gastos (
        id           SERIAL PRIMARY KEY,
        usuario_id   INTEGER NOT NULL ${claveUsuario(conClaveForanea)},
        gasto_id     INTEGER NOT NULL,
        datos        JSONB NOT NULL,
        eliminado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_papelera_gastos_usuario
        ON papelera_gastos(usuario_id, eliminado_en);
    `,
  },

  {
    // Depósitos, retiros y compras de dólares, en pesos o dólares.
    // En una compra: monto = dólares obtenidos, monto_pesos = pesos pagados.
    nombre: "ahorros",

    sql: (conClaveForanea) => `
      CREATE TABLE IF NOT EXISTS ahorros (
        id             SERIAL PRIMARY KEY,
        usuario_id     INTEGER NOT NULL ${claveUsuario(conClaveForanea)},
        fecha          DATE NOT NULL,
        tipo           VARCHAR(10) NOT NULL,
        moneda         CHAR(3) NOT NULL
          CHECK (moneda IN ('ARS', 'USD')),
        descripcion    VARCHAR(255) NOT NULL,
        monto          NUMERIC(14,2) NOT NULL CHECK (monto > 0),
        monto_pesos    NUMERIC(14,2),
        observaciones  TEXT,
        creado_en      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        actualizado_en TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_ahorros_usuario_fecha
        ON ahorros(usuario_id, fecha);

      -- Para tablas creadas antes de existir la compra de dólares
      ALTER TABLE ahorros
        ADD COLUMN IF NOT EXISTS monto_pesos NUMERIC(14,2);

      ALTER TABLE ahorros
        DROP CONSTRAINT IF EXISTS ahorros_tipo_check;

      ALTER TABLE ahorros
        ADD CONSTRAINT ahorros_tipo_check
        CHECK (tipo IN ('deposito', 'retiro', 'compra_usd'));

      ALTER TABLE ahorros
        DROP CONSTRAINT IF EXISTS ahorros_compra_check;

      ALTER TABLE ahorros
        ADD CONSTRAINT ahorros_compra_check
        CHECK (
          (tipo = 'compra_usd' AND moneda = 'USD' AND monto_pesos > 0)
          OR (tipo <> 'compra_usd' AND monto_pesos IS NULL)
        );
    `,
  },

  {
    // Metas de ahorro: un objetivo ("Vacaciones, $ 2.000.000 para julio")
    // en pesos o dólares. El avance es lo que ya tenía al crearla
    // (monto_inicial) más los movimientos de ahorro asignados a la meta
    // (ahorros.meta_id). fecha_objetivo es el día 1 del mes elegido
    // (vacía = sin fecha).
    nombre: "metas_ahorro",

    sql: (conClaveForanea) => `
      CREATE TABLE IF NOT EXISTS metas_ahorro (
        id             SERIAL PRIMARY KEY,
        usuario_id     INTEGER NOT NULL ${claveUsuario(conClaveForanea)},
        nombre         VARCHAR(100) NOT NULL,
        moneda         CHAR(3) NOT NULL
          CHECK (moneda IN ('ARS', 'USD')),
        monto_objetivo NUMERIC(14,2) NOT NULL CHECK (monto_objetivo > 0),
        monto_inicial  NUMERIC(14,2) NOT NULL DEFAULT 0
          CHECK (monto_inicial >= 0),
        fecha_objetivo DATE,
        creado_en      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        actualizado_en TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_metas_ahorro_usuario
        ON metas_ahorro(usuario_id);
    `,
  },

  {
    // Familias: los datos (gastos, orígenes, ingresos...) siguen
    // guardados con el usuario_id del titular; cada miembro ve y edita
    // los del titular. Quien no está en esta tabla es titular de su
    // propia familia (así nadie pierde sus datos). Una persona está en
    // una sola familia.
    nombre: "miembros_familia",

    sql: (conClaveForanea) => `
      CREATE TABLE IF NOT EXISTS miembros_familia (
        usuario_id INTEGER NOT NULL ${claveUsuario(conClaveForanea)},
        cuenta_id  INTEGER NOT NULL ${claveUsuario(conClaveForanea)},
        creado_en  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (usuario_id, cuenta_id),
        CHECK (usuario_id <> cuenta_id)
      );

      CREATE INDEX IF NOT EXISTS idx_miembros_familia_cuenta
        ON miembros_familia(cuenta_id);
    `,
  },

  {
    // Mails invitados a una familia: al ingresar con la cuenta de
    // Google de ese mail, la persona pasa a la familia.
    nombre: "invitaciones_familia",

    sql: (conClaveForanea) => `
      CREATE TABLE IF NOT EXISTS invitaciones_familia (
        id         SERIAL PRIMARY KEY,
        cuenta_id  INTEGER NOT NULL ${claveUsuario(conClaveForanea)},
        email      VARCHAR(255) NOT NULL,
        creado_en  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (cuenta_id, email)
      );
    `,
  },
];

// El nombre de un origen o categoría debe ser único por usuario, no entre
// todos los usuarios. Algunas bases tenían UNIQUE(nombre) global: se quita
// y se deja UNIQUE(usuario_id, nombre).
const sqlUnicidadPorUsuario = (tabla) => `
  DO $$
  DECLARE
    fila record;
    col_nombre smallint;
    col_usuario smallint;
  BEGIN
    SELECT attnum INTO col_nombre
    FROM pg_attribute
    WHERE attrelid = '${tabla}'::regclass AND attname = 'nombre';

    SELECT attnum INTO col_usuario
    FROM pg_attribute
    WHERE attrelid = '${tabla}'::regclass AND attname = 'usuario_id';

    -- Restricciones UNIQUE solo sobre "nombre"
    FOR fila IN
      SELECT conname
      FROM pg_constraint
      WHERE conrelid = '${tabla}'::regclass
        AND contype = 'u'
        AND conkey = ARRAY[col_nombre]
    LOOP
      EXECUTE format(
        'ALTER TABLE ${tabla} DROP CONSTRAINT %I',
        fila.conname
      );
    END LOOP;

    -- Índices únicos sueltos solo sobre "nombre"
    FOR fila IN
      SELECT i.indexrelid::regclass::text AS indice
      FROM pg_index i
      WHERE i.indrelid = '${tabla}'::regclass
        AND i.indisunique
        AND NOT i.indisprimary
        AND i.indnatts = 1
        AND i.indkey[0] = col_nombre
        AND NOT EXISTS (
          SELECT 1 FROM pg_constraint c
          WHERE c.conindid = i.indexrelid
        )
    LOOP
      EXECUTE format('DROP INDEX %s', fila.indice);
    END LOOP;

    -- Unicidad por usuario, si todavía no existe
    IF NOT EXISTS (
      SELECT 1
      FROM pg_index i
      WHERE i.indrelid = '${tabla}'::regclass
        AND i.indisunique
        AND i.indnatts = 2
        AND (
          (i.indkey[0] = col_usuario AND i.indkey[1] = col_nombre)
          OR (i.indkey[0] = col_nombre AND i.indkey[1] = col_usuario)
        )
    ) THEN
      EXECUTE 'CREATE UNIQUE INDEX ux_${tabla}_usuario_nombre
        ON ${tabla} (usuario_id, nombre)';
    END IF;
  END $$;
`;

const corregirUnicidad = async () => {
  for (const tabla of ["origenes_gasto", "categorias"]) {
    try {
      await pool.query(sqlUnicidadPorUsuario(tabla));
    } catch (error) {
      console.error(
        `❌ No se pudo ajustar la unicidad de ${tabla}:`,
        error.message
      );
    }
  }
};

// Columnas que se agregaron a tablas que ya existían.
const COLUMNAS = [
  {
    // Si el origen es una tarjeta (para comparar sus gastos con el mes
    // anterior). Los orígenes que ya existían quedan sin marcar.
    nombre: "origenes_gasto.es_tarjeta",

    sql: `
      ALTER TABLE origenes_gasto
        ADD COLUMN IF NOT EXISTS es_tarjeta BOOLEAN NOT NULL DEFAULT FALSE;
    `,
  },

  {
    // Tope mensual de gasto de la categoría (vacío = sin presupuesto)
    nombre: "categorias.presupuesto",

    sql: `
      ALTER TABLE categorias
        ADD COLUMN IF NOT EXISTS presupuesto NUMERIC(14,2)
        CHECK (presupuesto IS NULL OR presupuesto > 0);
    `,
  },

  {
    // Gasto en dólares: importe en USD y cotización usada. El monto
    // del gasto sigue siendo el importe en pesos.
    nombre: "gastos.monto_usd y cotizacion",

    sql: `
      ALTER TABLE gastos
        ADD COLUMN IF NOT EXISTS monto_usd NUMERIC(14,2),
        ADD COLUMN IF NOT EXISTS cotizacion NUMERIC(14,4);
    `,
  },

  {
    // Gasto fijo en dólares: importe en USD y cotización del último mes
    // cargado. Cada mes se genera con esa cotización (se puede cambiar
    // en el gasto del mes y queda para los siguientes).
    nombre: "gastos_fijos.monto_usd y cotizacion",

    sql: `
      ALTER TABLE gastos_fijos
        ADD COLUMN IF NOT EXISTS monto_usd NUMERIC(14,2),
        ADD COLUMN IF NOT EXISTS cotizacion NUMERIC(14,2);
    `,
  },

  {
    // Quién cargó y quién editó por última vez el gasto (persona que
    // inició sesión; en una familia compartida son distintas). Vacío en
    // los gastos anteriores y en los que cargan solos los gastos fijos.
    nombre: "gastos.creado_por y actualizado_por",

    sql: `
      ALTER TABLE gastos
        ADD COLUMN IF NOT EXISTS creado_por INTEGER
          REFERENCES usuarios(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS actualizado_por INTEGER
          REFERENCES usuarios(id) ON DELETE SET NULL;
    `,
  },

  {
    // Quién borró el gasto (para mostrarlo en la papelera)
    nombre: "papelera_gastos.eliminado_por",

    sql: `
      ALTER TABLE papelera_gastos
        ADD COLUMN IF NOT EXISTS eliminado_por INTEGER
          REFERENCES usuarios(id) ON DELETE SET NULL;
    `,
  },

  {
    // Si el gasto ya se pagó (tilde en Movimientos)
    nombre: "gastos.pagado",

    sql: `
      ALTER TABLE gastos
        ADD COLUMN IF NOT EXISTS pagado BOOLEAN NOT NULL DEFAULT FALSE;
    `,
  },

  {
    // Gasto fijo del que salió (o que lo repite)
    nombre: "gastos.gasto_fijo_id",

    sql: `
      ALTER TABLE gastos
        ADD COLUMN IF NOT EXISTS gasto_fijo_id INTEGER
        REFERENCES gastos_fijos(id) ON DELETE SET NULL;
    `,
  },

  {
    // Meta a la que va un movimiento de ahorro (vacía = sin meta). Si
    // se borra la meta, el movimiento queda y pierde la asignación.
    nombre: "ahorros.meta_id",

    sql: `
      ALTER TABLE ahorros
        ADD COLUMN IF NOT EXISTS meta_id INTEGER
        REFERENCES metas_ahorro(id) ON DELETE SET NULL;

      CREATE INDEX IF NOT EXISTS idx_ahorros_meta
        ON ahorros(meta_id);
    `,
  },
];

// Columnas de usuarios.
const COLUMNAS_USUARIOS = [
  {
    // Cuenta de Google vinculada (se ingresa solo con Google). Vacía
    // hasta el primer ingreso; ahí se vincula por email verificado.
    nombre: "usuarios.google_sub",

    sql: `
      ALTER TABLE usuarios
        ADD COLUMN IF NOT EXISTS google_sub VARCHAR(255);

      CREATE UNIQUE INDEX IF NOT EXISTS ux_usuarios_google_sub
        ON usuarios (google_sub);
    `,
  },

  {
    // Familia que la persona está usando (puede estar en varias).
    // Vacía = su propia cuenta. El servidor revisa en cada pedido que
    // siga siendo miembro de esa familia.
    nombre: "usuarios.cuenta_activa",

    sql: `
      ALTER TABLE usuarios
        ADD COLUMN IF NOT EXISTS cuenta_activa INTEGER;
    `,
  },

  {
    // Versión de sesión: va dentro del token al ingresar. "Cerrar
    // sesión en todos los dispositivos" la sube en 1 y así invalida
    // todos los tokens anteriores de esa persona (ver utils/sesion.js).
    nombre: "usuarios.sesion_version",

    sql: `
      ALTER TABLE usuarios
        ADD COLUMN IF NOT EXISTS sesion_version INTEGER NOT NULL DEFAULT 0;
    `,
  },
];

const agregarColumnas = async () => {
  for (const columna of [...COLUMNAS_USUARIOS, ...COLUMNAS]) {
    try {
      await pool.query(columna.sql);
    } catch (error) {
      console.error(
        `❌ No se pudo agregar la columna ${columna.nombre}:`,
        error.message
      );
    }
  }
};

export const ejecutarMigraciones = async () => {
  await corregirUnicidad();

  for (const tabla of TABLAS) {
    try {
      await pool.query(tabla.sql(true));
    } catch (error) {
      console.error(
        `⚠️ No se pudo crear la tabla ${tabla.nombre} con clave foránea:`,
        error.message
      );

      try {
        await pool.query(tabla.sql(false));
      } catch (errorSinClave) {
        console.error(
          `❌ No se pudo crear la tabla ${tabla.nombre}:`,
          errorSinClave.message
        );
      }
    }
  }

  // Después de las tablas: algunas columnas apuntan a tablas nuevas.
  await agregarColumnas();
};
