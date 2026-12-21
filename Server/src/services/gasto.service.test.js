import test from "node:test";
import assert from "node:assert/strict";

import { normalizarGasto } from "./gasto.service.js";

const base = {
  fecha: "2026-12-10",
  descripcion: "  Supermercado ",
  monto: "1500.5",
};

test("normaliza un gasto simple", () => {
  const g = normalizarGasto(base);

  assert.equal(g.descripcion, "Supermercado");
  assert.equal(g.monto, 1500.5);
  assert.equal(g.montoUsd, null);
  assert.equal(g.cuotaActual, null);
  assert.equal(g.categoriaId, null);
  assert.equal(g.pagado, false);
  assert.equal(g.fijo, null);
  assert.equal(g.observaciones, null);
  assert.ok(!("id" in g));
});

test("exige id cuando se actualiza", () => {
  assert.throws(() => normalizarGasto(base, true), /ID del gasto/);
  assert.equal(normalizarGasto({ ...base, id: "7" }, true).id, 7);
});

test("rechaza descripción vacía, larga o monto no positivo", () => {
  assert.throws(() => normalizarGasto({ ...base, descripcion: "  " }), /descripción es obligatoria/);
  assert.throws(
    () => normalizarGasto({ ...base, descripcion: "x".repeat(256) }),
    /255/
  );
  assert.throws(() => normalizarGasto({ ...base, monto: 0 }), /mayor a cero/);
  assert.throws(() => normalizarGasto({ ...base, monto: "abc" }), /mayor a cero/);
});

test("valida la fecha", () => {
  assert.throws(() => normalizarGasto({ ...base, fecha: "" }), /obligatoria/);
  assert.throws(() => normalizarGasto({ ...base, fecha: "2026-02-31" }), /inválida/);
});

test("cuotas: válidas, incoherentes y fijo ignorado en cuotas", () => {
  const g = normalizarGasto({
    ...base,
    cuotaActual: "2",
    cuotasTotales: "6",
    fijo: true,
    gastoFijoId: 3,
  });

  assert.equal(g.cuotaActual, 2);
  assert.equal(g.cuotasTotales, 6);
  assert.equal(g.fijo, null);
  assert.equal(g.gastoFijoId, null);

  assert.throws(
    () => normalizarGasto({ ...base, cuotaActual: 7, cuotasTotales: 6 }),
    /no puede ser mayor/
  );
  assert.throws(
    () => normalizarGasto({ ...base, cuotaActual: 1 }),
    /enteros mayores a cero/
  );
  assert.throws(
    () => normalizarGasto({ ...base, cuotaActual: 1.5, cuotasTotales: 3 }),
    /enteros mayores a cero/
  );
});

test("fijo y plantilla se respetan sin cuotas", () => {
  const g = normalizarGasto({ ...base, fijo: true, gastoFijoId: "4" });

  assert.equal(g.fijo, true);
  assert.equal(g.gastoFijoId, 4);
  assert.equal(normalizarGasto({ ...base, fijo: "si" }).fijo, null);
});

test("gasto en dólares: el servidor recalcula los pesos", () => {
  const g = normalizarGasto({
    ...base,
    monto: 1,
    montoUsd: 10.05,
    cotizacion: 1000.5,
  });

  assert.equal(g.montoUsd, 10.05);
  assert.equal(g.cotizacion, 1000.5);
  assert.equal(g.monto, 10055.03);
});

test("categoría y observaciones", () => {
  assert.equal(normalizarGasto({ ...base, categoriaId: "5" }).categoriaId, 5);
  assert.throws(() => normalizarGasto({ ...base, categoriaId: "x" }), /categoría/);
  assert.equal(normalizarGasto({ ...base, observaciones: " hola " }).observaciones, "hola");
  assert.throws(
    () => normalizarGasto({ ...base, observaciones: "x".repeat(1001) }),
    /1000/
  );
});
