import test from "node:test";
import assert from "node:assert/strict";

import {
  calcularMontoEnPesos,
  hayDatoDolar,
} from "./dolares.js";

test("convierte dólares a pesos con la cotización", () => {
  assert.deepEqual(calcularMontoEnPesos(50, 1350), {
    montoUsd: 50,
    cotizacion: 1350,
    monto: 67500,
  });
});

test("redondea al centavo sin errores de coma flotante", () => {
  // 10,05 × 1000,5 = 10055,025 → 10055,03 (la mitad sube)
  assert.equal(calcularMontoEnPesos(10.05, 1000.5).monto, 10055.03);
  assert.equal(calcularMontoEnPesos(0.1, 3).monto, 0.3);
});

test("la cotización se redondea a 2 decimales antes de calcular", () => {
  // 1234,5678 → 1234,57: se guarda 1234,57 y se calcula con ese valor
  assert.deepEqual(calcularMontoEnPesos("19.99", "1234.5678"), {
    montoUsd: 19.99,
    cotizacion: 1234.57,
    monto: 24679.05,
  });

  // 1,005 no cae a 1,00 por coma flotante
  assert.equal(calcularMontoEnPesos(100, 1.005).cotizacion, 1.01);

  // lo que se ve (USD × cotización) es lo que se guarda
  const r = calcularMontoEnPesos(33.33, 1405.55);
  assert.equal(r.monto, Math.round(r.montoUsd * r.cotizacion * 100) / 100);
});

test("rechaza importes o cotizaciones inválidos", () => {
  assert.throws(() => calcularMontoEnPesos(0, 1000), /dólares/);
  assert.throws(() => calcularMontoEnPesos(10, ""), /cotización/);
  assert.throws(() => calcularMontoEnPesos(10, -1), /cotización/);
  assert.throws(() => calcularMontoEnPesos("abc", 1000), /dólares/);
  assert.throws(() => calcularMontoEnPesos(1e8, 1000), /grande/);
  assert.throws(() => calcularMontoEnPesos(0.001, 1000), /dólares/);
});

test("detecta si se cargó algún dato en dólares", () => {
  assert.equal(hayDatoDolar("", null), false);
  assert.equal(hayDatoDolar(undefined, undefined), false);
  assert.equal(hayDatoDolar(10, ""), true);
  assert.equal(hayDatoDolar("", 1300), true);
});
