import { test } from "node:test";
import assert from "node:assert/strict";

import { armarComparativaTarjetas } from "./comparativaTarjetas.js";

const NOVIEMBRE = { anio: 2026, mes: 11 };

test("sin orígenes marcados como tarjeta devuelve null", () => {
  assert.equal(armarComparativaTarjetas([], NOVIEMBRE), null);
  assert.equal(armarComparativaTarjetas(undefined, NOVIEMBRE), null);
});

test("convierte los montos de la base (texto) y compara cada tarjeta", () => {
  const resultado = armarComparativaTarjetas(
    [
      { id: 1, nombre: "Mastercard", actual: "150000.00", anterior: "100000.00" },
      { id: 2, nombre: "Visa", actual: "80000.50", anterior: "100000.00" },
    ],
    NOVIEMBRE
  );

  assert.deepEqual(resultado.mesAnterior, NOVIEMBRE);

  assert.deepEqual(resultado.origenes, [
    {
      id: 1,
      nombre: "Mastercard",
      actual: 150000,
      anterior: 100000,
      diferencia: 50000,
      variacion: 50,
    },
    {
      id: 2,
      nombre: "Visa",
      actual: 80000.5,
      anterior: 100000,
      diferencia: -19999.5,
      variacion: -20,
    },
  ]);

  assert.deepEqual(resultado.total, {
    actual: 230000.5,
    anterior: 200000,
    diferencia: 30000.5,
    variacion: 15,
  });
});

test("si el mes anterior no tuvo gastos la variación queda en null", () => {
  const { origenes, total } = armarComparativaTarjetas(
    [{ id: 3, nombre: "Naranja", actual: "5000", anterior: "0" }],
    NOVIEMBRE
  );

  assert.equal(origenes[0].variacion, null);
  assert.equal(origenes[0].diferencia, 5000);
  assert.equal(total.variacion, null);
});

test("una tarjeta sin gastos en ninguno de los dos meses queda en cero", () => {
  const { origenes, total } = armarComparativaTarjetas(
    [{ id: 4, nombre: "Amex", actual: null, anterior: undefined }],
    NOVIEMBRE
  );

  assert.deepEqual(origenes[0], {
    id: 4,
    nombre: "Amex",
    actual: 0,
    anterior: 0,
    diferencia: 0,
    variacion: null,
  });
  assert.equal(total.actual, 0);
});

test("la variación se redondea a dos decimales", () => {
  const { total } = armarComparativaTarjetas(
    [{ id: 5, nombre: "Visa", actual: "100", anterior: "300" }],
    NOVIEMBRE
  );

  assert.equal(total.variacion, -66.67);
});
