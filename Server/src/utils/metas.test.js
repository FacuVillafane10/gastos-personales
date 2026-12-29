import { test } from "node:test";
import assert from "node:assert/strict";

import {
  calcularAvanceMeta,
  mesActualArgentina,
  normalizarMeta,
  primerDiaDelMes,
} from "./metas.js";

const DICIEMBRE = { anio: 2026, mes: 12 };

const meta = (extra = {}) => ({
  id: 1,
  nombre: "Vacaciones",
  moneda: "ARS",
  monto_objetivo: "2000000.00",
  monto_inicial: "0.00",
  fecha_objetivo: "2027-07-01",
  aportado: "0",
  aportado_antes: "0",
  movimientos: "0",
  ...extra,
});

test("reparte lo que falta en los meses que quedan, este incluido", () => {
  // diciembre a julio = 8 meses
  const avance = calcularAvanceMeta(meta(), DICIEMBRE);

  assert.equal(avance.estado, "en_curso");
  assert.equal(avance.mesesRestantes, 8);
  assert.equal(avance.porMes, 250000);
  assert.equal(avance.faltaEsteMes, 250000);
  assert.equal(avance.falta, 2000000);
  assert.equal(avance.porcentaje, 0);
});

test("lo que ya tenía y lo guardado antes de este mes bajan la cuota", () => {
  const avance = calcularAvanceMeta(
    meta({ monto_inicial: "400000", aportado: "400000", aportado_antes: "400000" }),
    DICIEMBRE
  );

  assert.equal(avance.avance, 800000);
  assert.equal(avance.porcentaje, 40);
  assert.equal(avance.porMes, 150000);
  assert.equal(avance.esteMes, 0);
});

test("lo guardado este mes se descuenta de lo que falta este mes", () => {
  const avance = calcularAvanceMeta(
    meta({ aportado: "100000", aportado_antes: "0" }),
    DICIEMBRE
  );

  // la cuota del mes no cambia al depositar: se ve cuánto falta de ella
  assert.equal(avance.porMes, 250000);
  assert.equal(avance.esteMes, 100000);
  assert.equal(avance.faltaEsteMes, 150000);
});

test("si este mes ya guardó la cuota, no le falta nada este mes", () => {
  const avance = calcularAvanceMeta(
    meta({ aportado: "300000", aportado_antes: "0" }),
    DICIEMBRE
  );

  assert.equal(avance.faltaEsteMes, 0);
});

test("un retiro asignado resta del avance", () => {
  const avance = calcularAvanceMeta(
    meta({ aportado: "-50000", aportado_antes: "0", monto_inicial: "100000" }),
    DICIEMBRE
  );

  assert.equal(avance.avance, 50000);
  assert.equal(avance.esteMes, -50000);
  // 1.900.000 / 8 = 237.500, más los 50.000 retirados este mes
  assert.equal(avance.porMes, 237500);
  assert.equal(avance.faltaEsteMes, 287500);
});

test("el porcentaje no baja de 0 ni pasa de 100", () => {
  assert.equal(
    calcularAvanceMeta(meta({ aportado: "-10" }), DICIEMBRE).porcentaje,
    0
  );
  assert.equal(
    calcularAvanceMeta(meta({ aportado: "3000000" }), DICIEMBRE).porcentaje,
    100
  );
});

test("llegar al objetivo la marca cumplida aunque la fecha haya pasado", () => {
  const avance = calcularAvanceMeta(
    meta({ aportado: "2000000", fecha_objetivo: "2026-07-01" }),
    DICIEMBRE
  );

  assert.equal(avance.estado, "cumplida");
  assert.equal(avance.falta, 0);
  assert.equal(avance.porMes, null);
});

test("con el mes objetivo pasado y sin llegar, queda vencida", () => {
  const avance = calcularAvanceMeta(
    meta({ aportado: "500000", fecha_objetivo: "2026-11-01" }),
    DICIEMBRE
  );

  assert.equal(avance.estado, "vencida");
  assert.equal(avance.falta, 1500000);
  assert.equal(avance.porMes, null);
});

test("el mes objetivo es este mes: falta todo en un mes", () => {
  const avance = calcularAvanceMeta(
    meta({ aportado: "1500000", aportado_antes: "1500000", fecha_objetivo: "2026-12-01" }),
    DICIEMBRE
  );

  assert.equal(avance.mesesRestantes, 1);
  assert.equal(avance.porMes, 500000);
});

test("sin fecha solo dice cuánto falta", () => {
  const avance = calcularAvanceMeta(
    meta({ fecha_objetivo: null, aportado: "500000" }),
    DICIEMBRE
  );

  assert.equal(avance.estado, "sin_fecha");
  assert.equal(avance.falta, 1500000);
  assert.equal(avance.porMes, null);
});

test("redondea la cuota hacia arriba: pesos enteros, dólares al centavo", () => {
  // 1.000.000 en 3 meses = 333.333,33 → 333.334
  const pesos = calcularAvanceMeta(
    meta({ monto_objetivo: "1000000", fecha_objetivo: "2027-02-01" }),
    DICIEMBRE
  );

  assert.equal(pesos.porMes, 333334);

  // US$ 1.000 en 3 meses = 333,333... → 333,34
  const dolares = calcularAvanceMeta(
    meta({ moneda: "USD", monto_objetivo: "1000", fecha_objetivo: "2027-02-01" }),
    DICIEMBRE
  );

  assert.equal(dolares.porMes, 333.34);
});

test("acepta la moneda con espacios (CHAR(3) de la base)", () => {
  assert.equal(
    calcularAvanceMeta(meta({ moneda: "USD" }), DICIEMBRE).moneda,
    "USD"
  );
});

test("normaliza una meta válida y guarda el mes como día 1", () => {
  assert.deepEqual(
    normalizarMeta({
      nombre: "  Vacaciones ",
      moneda: "ARS",
      montoObjetivo: "2000000",
      montoInicial: "",
      fechaObjetivo: "2027-07",
    }),
    {
      nombre: "Vacaciones",
      moneda: "ARS",
      montoObjetivo: 2000000,
      montoInicial: 0,
      fechaObjetivo: "2027-07-01",
    }
  );

  assert.equal(
    normalizarMeta({
      nombre: "Fondo",
      moneda: "USD",
      montoObjetivo: 1000.555,
      fechaObjetivo: "2027-03-15",
    }).fechaObjetivo,
    "2027-03-01"
  );

  assert.equal(
    normalizarMeta({ nombre: "Fondo", moneda: "USD", montoObjetivo: 10 })
      .fechaObjetivo,
    null
  );
});

test("rechaza metas inválidas", () => {
  const base = { nombre: "Auto", moneda: "ARS", montoObjetivo: 100 };

  assert.throws(() => normalizarMeta(null), /inválida/);
  assert.throws(() => normalizarMeta({ ...base, nombre: "  " }), /nombre/);
  assert.throws(() => normalizarMeta({ ...base, nombre: "x".repeat(101) }), /100/);
  assert.throws(() => normalizarMeta({ ...base, moneda: "EUR" }), /moneda/);
  assert.throws(() => normalizarMeta({ ...base, montoObjetivo: 0 }), /objetivo/);
  assert.throws(() => normalizarMeta({ ...base, montoObjetivo: "" }), /objetivo/);
  assert.throws(() => normalizarMeta({ ...base, montoObjetivo: 1e12 }), /grande/);
  assert.throws(() => normalizarMeta({ ...base, montoInicial: -1 }), /negativo/);
  assert.throws(() => normalizarMeta({ ...base, fechaObjetivo: "julio" }), /mes/);
  assert.throws(() => normalizarMeta({ ...base, fechaObjetivo: "2027-13" }), /mes/);
});

test("el mes actual se toma en hora de Argentina", () => {
  // 1 de enero 01:00 UTC = 31 de diciembre 22:00 en Argentina
  assert.deepEqual(
    mesActualArgentina(new Date("2027-01-01T01:00:00Z")),
    DICIEMBRE
  );
  assert.equal(primerDiaDelMes({ anio: 2027, mes: 3 }), "2027-03-01");
});
