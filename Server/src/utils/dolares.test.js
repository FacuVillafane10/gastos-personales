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
  assert.equal(calcularMontoEnPesos("19.99", "1234.5678").monto, 24679.01);
});

test("rechaza importes o cotizaciones inválidos", () => {
  assert.throws(() => calcularMontoEnPesos(0, 1000), /dólares/);
  assert.throws(() => calcularMontoEnPesos(10, ""), /cotización/);
  assert.throws(() => calcularMontoEnPesos(10, -1), /cotización/);
  assert.throws(() => calcularMontoEnPesos("abc", 1000), /dólares/);
  assert.throws(() => calcularMontoEnPesos(1e8, 1000), /grande/);
});

test("detecta si se cargó algún dato en dólares", () => {
  assert.equal(hayDatoDolar("", null), false);
  assert.equal(hayDatoDolar(undefined, undefined), false);
  assert.equal(hayDatoDolar(10, ""), true);
  assert.equal(hayDatoDolar("", 1300), true);
});
