import pg from "pg";
import "dotenv/config";

import { fijarSslMode } from "./sslmode.js";

const { Pool } = pg;


// ===================================
// CONFIGURACIÓN DE POSTGRESQL
// ===================================

const configuracion =
  process.env.DATABASE_URL
    ? {
        // PRODUCCIÓN - NEON
        // sslmode=verify-full explícito: mismo
        // comportamiento que hoy, sin el aviso de pg
        connectionString: fijarSslMode(
          process.env.DATABASE_URL
        ),
      }
    : {
        // DESARROLLO LOCAL
        host:
          process.env.DB_HOST,

        port:
          process.env.DB_PORT
            ? Number(
                process.env.DB_PORT
              )
            : 5432,

        user:
          process.env.DB_USER,

        password:
          process.env.DB_PASSWORD,

        database:
          process.env.DB_NAME,
      };


// Abrir una conexión con Neon lleva varias idas y vueltas (TLS y clave).
// Por defecto pg las cierra a los 10 s sin uso, y casi cada cambio de
// sección las volvía a abrir. Se conservan 4 minutos: menos que los 5 que
// espera Neon para suspender la base (una conexión sin uso no lo impide).
const INACTIVIDAD_MAXIMA_MS = 4 * 60 * 1000;

const pool = new Pool({
  ...configuracion,
  idleTimeoutMillis: INACTIVIDAD_MAXIMA_MS,
  keepAlive: true,
});

// Si la base corta una conexión sin uso, el pool la descarta y abre otra.
// Sin este oyente, ese corte tiraría abajo el servidor.
pool.on("error", (error) => {
  console.error(
    "Se cortó una conexión sin uso con PostgreSQL:",
    error.message
  );
});


export default pool;