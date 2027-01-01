// Entorno de las pruebas que usan una base PostgreSQL de verdad.
//
// SOLO corren contra una base local y descartable: la que arma el CI
// (servicio postgres de GitHub Actions) o una que levantes en tu
// compu. La dirección va en PRUEBA_DATABASE_URL y tiene que apuntar a
// localhost y a una base cuyo nombre diga "prueba" o "test". Si no,
// las pruebas se niegan a arrancar: borran y vuelven a crear todas las
// tablas, así que nunca deben tocar la base real (Neon).
//
// Ejemplo local:
//   PRUEBA_DATABASE_URL=postgres://postgres@localhost:5432/gastos_prueba npm test

import { readFile } from "node:fs/promises";

import jwt from "jsonwebtoken";

export const URL_PRUEBA = process.env.PRUEBA_DATABASE_URL || "";

const HOSTS_LOCALES = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

// Clave solo para firmar los tokens de las pruebas (no es la real).
const CLAVE_JWT_PRUEBA = "clave-solo-para-pruebas-de-aislamiento";

export const verificarBaseDePrueba = (url) => {
  let direccion;

  try {
    direccion = new URL(url);
  } catch {
    throw new Error("PRUEBA_DATABASE_URL no es una dirección válida");
  }

  const base = direccion.pathname.slice(1);

  if (!HOSTS_LOCALES.has(direccion.hostname)) {
    throw new Error(
      `PRUEBA_DATABASE_URL tiene que ser una base local (es ${direccion.hostname})`
    );
  }

  if (!/prueba|test/i.test(base)) {
    throw new Error(
      `El nombre de la base de prueba tiene que decir "prueba" o "test" (es "${base}")`
    );
  }

  // Sin SSL: es una base local
  if (!direccion.searchParams.has("sslmode")) {
    direccion.searchParams.set("sslmode", "disable");
  }

  return direccion.toString();
};

// Prepara las variables ANTES de importar la app: dotenv no pisa las
// que ya existen, así un .env local (con la base real) no se usa.
export const prepararVariables = () => {
  process.env.DATABASE_URL = verificarBaseDePrueba(URL_PRUEBA);
  process.env.JWT_SECRET = CLAVE_JWT_PRUEBA;
  process.env.SIN_INICIAR_SERVIDOR = "1";
  process.env.NODE_ENV = "test";
};

// Borra todo y crea las tablas como en producción: schema.sql, el
// script de familias y las migraciones que corren al arrancar.
export const crearTablas = async (pool, ejecutarMigraciones) => {
  const leer = (ruta) =>
    readFile(new URL(ruta, import.meta.url), "utf8");

  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await pool.query(await leer("../database/schema.sql"));
  await pool.query(
    await leer("../database/scripts/2026-12-login-google.sql")
  );

  // Las migraciones avisan por consola si algo falla pero no cortan:
  // acá un error tiene que hacer fallar las pruebas.
  const errores = [];
  const consolaOriginal = console.error;

  console.error = (...partes) => errores.push(partes.join(" "));

  try {
    await ejecutarMigraciones();
  } finally {
    console.error = consolaOriginal;
  }

  if (errores.length > 0) {
    throw new Error(`Fallaron las migraciones:\n${errores.join("\n")}`);
  }
};

// Token de sesión como el que da el ingreso con Google.
export const tokenDe = (personaId, sesionVersion = 0, clave = CLAVE_JWT_PRUEBA) =>
  jwt.sign({ sv: sesionVersion }, clave, {
    subject: String(personaId),
    expiresIn: "1h",
    algorithm: "HS256",
  });
