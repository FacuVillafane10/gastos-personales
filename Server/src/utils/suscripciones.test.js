import { test } from "node:test";
import assert from "node:assert/strict";

import {
  detectarSuscripciones,
  normalizarDescripcion,
} from "./suscripciones.js";

const DICIEMBRE = { anio: 2026, mes: 12 };

// Un cobro por mes, de septiembre a diciembre 2026
const cobro = (mes, descripcion, monto, extra = {}) => ({
  anio: 2026,
  mes,
  fecha: `2026-${String(mes).padStart(2, "0")}-05`,
  descripcion,
  monto: String(monto),
  monto_usd: null,
  origen_id: 1,
  origen: "Visa",
  ...extra,
});

test("normaliza tildes, mayúsculas, signos y códigos con números", () => {
  assert.equal(
    normalizarDescripcion("SPOTIFY P1A2B3C"),
    "spotify"
  );
  assert.equal(normalizarDescripcion("Netflix.com"), "netflix com");
  assert.equal(
    normalizarDescripcion("Suscripción  Música 123"),
    "suscripcion musica"
  );
  assert.equal(normalizarDescripcion("12345"), "");
});

test("detecta un cobro igual en meses seguidos y calcula mensual y anual", () => {
  const resultado = detectarSuscripciones(
    [
      cobro(9, "NETFLIX.COM", 8000),
      cobro(10, "NETFLIX.COM", 8000),
      cobro(11, "NETFLIX.COM", 8000),
      cobro(12, "NETFLIX.COM", 8000),
    ],
    DICIEMBRE
  );

  assert.equal(resultado.suscripciones.length, 1);
  assert.deepEqual(resultado.suscripciones[0], {
    descripcion: "NETFLIX.COM",
    origenId: 1,
    origen: "Visa",
    montoMensual: 8000,
    montoUsd: null,
    ultimoCobro: "2026-12-05",
    meses: 4,
  });
  assert.equal(resultado.totalMensual, 8000);
  assert.equal(resultado.totalAnual, 96000);
});

test("agrupa aunque el resumen cambie el código de cada mes", () => {
  const { suscripciones } = detectarSuscripciones(
    [
      cobro(10, "SPOTIFY P1A2B3", 4000),
      cobro(11, "Spotify P9Z8Y7", 4000),
      cobro(12, "SPOTIFY  Q4W5E6", 4000),
    ],
    DICIEMBRE
  );

  assert.equal(suscripciones.length, 1);
  assert.equal(suscripciones[0].descripcion, "SPOTIFY  Q4W5E6");
});

test("con menos de 3 meses no es suscripción", () => {
  const { suscripciones } = detectarSuscripciones(
    [cobro(11, "Disney", 5000), cobro(12, "Disney", 5000)],
    DICIEMBRE
  );

  assert.equal(suscripciones.length, 0);
});

test("dos cobros con el mismo nombre en un mes la descartan (ej. el súper)", () => {
  const { suscripciones } = detectarSuscripciones(
    [
      cobro(10, "COTO", 20000),
      cobro(11, "COTO", 20000),
      cobro(12, "COTO", 20000),
      cobro(12, "COTO", 15000),
    ],
    DICIEMBRE
  );

  assert.equal(suscripciones.length, 0);
});

test("si el importe cambia mucho de un mes a otro no es suscripción", () => {
  const { suscripciones } = detectarSuscripciones(
    [
      cobro(10, "Farmacia", 10000),
      cobro(11, "Farmacia", 30000),
      cobro(12, "Farmacia", 12000),
    ],
    DICIEMBRE
  );

  assert.equal(suscripciones.length, 0);
});

test("acepta aumentos chicos (hasta 25% de un mes a otro)", () => {
  const resultado = detectarSuscripciones(
    [
      cobro(10, "YouTube Premium", 3000),
      cobro(11, "YouTube Premium", 3000),
      cobro(12, "YouTube Premium", 3600),
    ],
    DICIEMBRE
  );

  assert.equal(resultado.suscripciones.length, 1);
  // El mensual es el último cobro
  assert.equal(resultado.totalMensual, 3600);
});

test("en dólares compara los dólares aunque los pesos cambien por la cotización", () => {
  const usd = (mes, pesos) =>
    cobro(mes, "Google One", pesos, { monto_usd: "2.99" });

  const { suscripciones } = detectarSuscripciones(
    [usd(10, 2990), usd(11, 4500), usd(12, 5980)],
    DICIEMBRE
  );

  assert.equal(suscripciones.length, 1);
  assert.equal(suscripciones[0].montoUsd, 2.99);
  assert.equal(suscripciones[0].montoMensual, 5980);
});

test("si dejó de cobrarse hace más de un mes ya no cuenta", () => {
  const { suscripciones } = detectarSuscripciones(
    [
      cobro(8, "HBO Max", 6000),
      cobro(9, "HBO Max", 6000),
      cobro(10, "HBO Max", 6000),
    ],
    DICIEMBRE
  );

  assert.equal(suscripciones.length, 0);
});

test("cuenta si el último cobro es del mes anterior (resumen corrido)", () => {
  const { suscripciones } = detectarSuscripciones(
    [
      cobro(9, "Paramount", 5000),
      cobro(10, "Paramount", 5000),
      cobro(11, "Paramount", 5000),
    ],
    DICIEMBRE
  );

  assert.equal(suscripciones.length, 1);
});

test("ignora devoluciones y descripciones sin letras", () => {
  const { suscripciones } = detectarSuscripciones(
    [
      cobro(10, "Netflix", -8000),
      cobro(11, "Netflix", -8000),
      cobro(12, "Netflix", -8000),
      cobro(10, "000123", 100),
      cobro(11, "000456", 100),
      cobro(12, "000789", 100),
    ],
    DICIEMBRE
  );

  assert.equal(suscripciones.length, 0);
});

test("cruza el cambio de año y ordena de mayor a menor", () => {
  const enero = { anio: 2027, mes: 1 };

  const fila = (anio, mes, descripcion, monto) => ({
    ...cobro(mes, descripcion, monto),
    anio,
    fecha: `${anio}-${String(mes).padStart(2, "0")}-05`,
  });

  const resultado = detectarSuscripciones(
    [
      fila(2026, 11, "Spotify", 4000),
      fila(2026, 11, "Netflix", 8000),
      fila(2026, 12, "Spotify", 4000),
      fila(2026, 12, "Netflix", 8000),
      fila(2027, 1, "Spotify", 4000),
      fila(2027, 1, "Netflix", 8000),
    ],
    enero
  );

  assert.deepEqual(
    resultado.suscripciones.map((s) => s.descripcion),
    ["Netflix", "Spotify"]
  );
  assert.equal(resultado.totalMensual, 12000);
  assert.equal(resultado.totalAnual, 144000);
});
