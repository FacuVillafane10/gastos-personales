import test from "node:test";
import assert from "node:assert/strict";

import {
  emparejarCopias,
  generarCopias,
} from "./copiarGastos.js";

const gasto = (extra) => ({
  id: 1,
  fecha: "2026-01-31",
  descripcion: "Alquiler",
  monto: "1000.00",
  categoria_id: 5,
  cuota_actual: null,
  cuotas_totales: null,
  monto_usd: null,
  cotizacion: null,
  observaciones: null,
  ...extra,
});

const generar = (gastosOrigen, destino = { anio: 2026, mes: 2 }) =>
  generarCopias({
    gastosOrigen,
    ...destino,
    anioOrigen: 2026,
    mesOrigen: 1,
    idsCategoriasValidas: new Set([5]),
  });

test("copia el día ajustado al largo del mes destino", () => {
  const { copias } = generar([gasto()]);

  assert.equal(copias[0].fecha, "2026-02-28");
  assert.equal(copias[0].monto, 1000);
  assert.equal(copias[0].categoriaId, 5);
});

test("año bisiesto: 31/01 pasa al 29/02", () => {
  const { copias } = generar([gasto()], { anio: 2028, mes: 2 });

  assert.equal(copias[0].fecha, "2028-02-29");
});

test("avanza las cuotas y descarta las terminadas", () => {
  const { copias, cuotasFinalizadas } = generar([
    gasto({ id: 1, cuota_actual: 2, cuotas_totales: 6 }),
    gasto({ id: 2, descripcion: "Última", cuota_actual: 6, cuotas_totales: 6 }),
  ]);

  assert.equal(copias.length, 1);
  assert.equal(copias[0].cuotaActual, 3);
  assert.equal(copias[0].cuotasTotales, 6);
  assert.equal(cuotasFinalizadas, 1);
});

test("copiar hacia un mes anterior retrocede la cuota y descarta la que no existía", () => {
  const { copias, cuotasFinalizadas } = generarCopias({
    gastosOrigen: [
      gasto({ id: 1, cuota_actual: 3, cuotas_totales: 6 }),
      gasto({ id: 2, descripcion: "Nueva", cuota_actual: 1, cuotas_totales: 6 }),
    ],
    anio: 2025,
    mes: 12,
    anioOrigen: 2026,
    mesOrigen: 1,
    idsCategoriasValidas: new Set([5]),
  });

  assert.equal(copias.length, 1);
  assert.equal(copias[0].cuotaActual, 2);
  assert.equal(cuotasFinalizadas, 1);
});

test("cruza el año al avanzar cuotas", () => {
  const { copias } = generarCopias({
    gastosOrigen: [gasto({ fecha: "2026-11-15", cuota_actual: 1, cuotas_totales: 4 })],
    anio: 2027,
    mes: 1,
    anioOrigen: 2026,
    mesOrigen: 11,
    idsCategoriasValidas: new Set([5]),
  });

  assert.equal(copias[0].fecha, "2027-01-15");
  assert.equal(copias[0].cuotaActual, 3);
});

test("la categoría que ya no existe queda sin categoría", () => {
  const { copias } = generar([gasto({ categoria_id: 99 })]);

  assert.equal(copias[0].categoriaId, null);
});

test("un gasto en dólares conserva USD y cotización", () => {
  const { copias } = generar([
    gasto({ monto: "10055.03", monto_usd: "10.05", cotizacion: "1000.50" }),
  ]);

  assert.equal(copias[0].enUsd, true);
  assert.equal(copias[0].montoUsd, 10.05);
  assert.equal(copias[0].cotizacion, 1000.5);
});

test("un gasto en pesos no queda marcado como dólares", () => {
  const { copias } = generar([gasto()]);

  assert.equal(copias[0].enUsd, false);
  assert.equal(copias[0].montoUsd, "");
});

test("emparejarCopias: una cuota ya cargada no se vuelve a traer", () => {
  const { copias } = generar([
    gasto({ cuota_actual: 2, cuotas_totales: 6, descripcion: "TV" }),
  ]);

  const [par] = emparejarCopias(copias, [
    { id: 9, descripcion: "tv ", cuota_actual: 3, cuotas_totales: 6, monto: "1000.00" },
  ]);

  assert.equal(par.yaEsta, true);
  assert.equal(par.existente.id, 9);
});

test("emparejarCopias: un gasto simple con la misma descripción se actualiza una sola vez", () => {
  const copias = [
    { descripcion: "Luz", cuotaActual: "", cuotasTotales: "", monto: 1 },
    { descripcion: "Luz", cuotaActual: "", cuotasTotales: "", monto: 2 },
  ];

  const pares = emparejarCopias(copias, [
    { id: 4, descripcion: "luz", cuota_actual: null, cuotas_totales: null, monto: "5" },
  ]);

  assert.equal(pares[0].existente.id, 4);
  assert.equal(pares[1].existente, null);
});
