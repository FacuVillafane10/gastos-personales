import { test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

import { fijarSslMode } from "./sslmode.js";

const BASE = "postgresql://usuario:clave@ejemplo.neon.tech/neondb";

test("cambia sslmode=require por verify-full y deja el resto igual", () => {
  assert.equal(
    fijarSslMode(`${BASE}?sslmode=require&channel_binding=require`),
    `${BASE}?sslmode=verify-full&channel_binding=require`
  );
});

test("también cambia prefer y verify-ca, aunque no sea el primer parámetro", () => {
  assert.equal(
    fijarSslMode(`${BASE}?channel_binding=require&sslmode=prefer`),
    `${BASE}?channel_binding=require&sslmode=verify-full`
  );
  assert.equal(
    fijarSslMode(`${BASE}?sslmode=verify-ca`),
    `${BASE}?sslmode=verify-full`
  );
});

test("no toca disable, no-verify, verify-full ni cadenas sin sslmode", () => {
  for (const cadena of [
    `${BASE}?sslmode=disable`,
    `${BASE}?sslmode=no-verify`,
    `${BASE}?sslmode=verify-full`,
    BASE,
  ]) {
    assert.equal(fijarSslMode(cadena), cadena);
  }
});

test("respeta uselibpqcompat=true", () => {
  const cadena = `${BASE}?uselibpqcompat=true&sslmode=require`;
  assert.equal(fijarSslMode(cadena), cadena);
});

test("devuelve undefined si no hay cadena", () => {
  assert.equal(fijarSslMode(undefined), undefined);
});

test("pg no emite el aviso de SSL y sigue verificando el certificado", () => {
  const avisos = [];
  const capturar = (aviso) => avisos.push(aviso.message);
  process.on("warning", capturar);

  // El constructor de Client solo lee la configuración: no se conecta.
  const client = new pg.Client({
    connectionString: fijarSslMode(
      `${BASE}?sslmode=require&channel_binding=require`
    ),
  });

  return new Promise((resolve) => setImmediate(resolve)).then(() => {
    process.off("warning", capturar);

    assert.deepEqual(
      avisos.filter((mensaje) => mensaje.includes("SSL modes")),
      []
    );
    assert.ok(client.ssl);
    assert.notEqual(client.ssl.rejectUnauthorized, false);
  });
});
