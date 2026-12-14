import { test } from "node:test";
import assert from "node:assert/strict";

import { armarEvolucion } from "./evolucion.js";

test("convierte los montos de la base (texto) a números y suma el total", () => {
  const resultado = armarEvolucion([
    {
      anio: 2026,
      mes: 11,
      cuotas: "1500.50",
      fijos: "20000.00",
      otros: "3499.50",
    },
  ]);

  assert.deepEqual(resultado, [
    {
      anio: 2026,
      mes: 11,
      cuotas: 1500.5,
      fijos: 20000,
      otros: 3499.5,
      total: 25000,
    },
  ]);
});

test("un mes sin gastos queda en cero", () => {
  const [mes] = armarEvolucion([
    { anio: 2026, mes: 7, cuotas: null, fijos: "0", otros: undefined },
  ]);

  assert.equal(mes.total, 0);
  assert.equal(mes.cuotas, 0);
  assert.equal(mes.otros, 0);
});

test("respeta el orden de los meses", () => {
  const resultado = armarEvolucion([
    { anio: 2025, mes: 12, cuotas: 0, fijos: 0, otros: 1 },
    { anio: 2026, mes: 1, cuotas: 0, fijos: 0, otros: 2 },
  ]);

  assert.deepEqual(
    resultado.map(({ anio, mes }) => `${anio}-${mes}`),
    ["2025-12", "2026-1"]
  );
});
