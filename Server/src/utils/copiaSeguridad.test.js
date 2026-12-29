import { test } from "node:test";
import assert from "node:assert/strict";

import {
  TABLAS_COPIA,
  VERSION_COPIA,
  armarCopia,
  idsDePersonas,
  periodoDeGastos,
} from "./copiaSeguridad.js";

test("idsDePersonas junta autores de gastos y papelera sin repetir", () => {
  const ids = idsDePersonas({
    gastos: [
      { creado_por: 3, actualizado_por: 1 },
      { creado_por: null, actualizado_por: null },
      { creado_por: 1, actualizado_por: 3 },
    ],
    papelera: [{ eliminado_por: 7 }, { eliminado_por: null }],
  });

  assert.deepEqual(ids, [1, 3, 7]);
});

test("idsDePersonas sin datos devuelve una lista vacía", () => {
  assert.deepEqual(idsDePersonas({}), []);
});

test("periodoDeGastos da el primer y el último mes", () => {
  assert.deepEqual(
    periodoDeGastos([
      { fecha: "2026-03-15" },
      { fecha: "2025-11-02" },
      { fecha: "2026-12-31" },
    ]),
    { desde: "2025-11", hasta: "2026-12" }
  );
});

test("periodoDeGastos sin gastos es null", () => {
  assert.equal(periodoDeGastos([]), null);
});

test("armarCopia incluye todas las tablas, aunque estén vacías", () => {
  const copia = armarCopia({
    cuenta: { id: 5, nombre: "Facu", email: "no@va.com" },
    personas: [{ id: 5, nombre: "Facu", email: "no@va.com" }],
    datos: {
      gastos: [{ id: 1, fecha: "2026-12-04", monto: 1500.5 }],
      ingresos: [{ id: 2, fecha: "2026-12-01", monto: 900000 }],
    },
    generadaEn: new Date("2026-12-25T23:00:00Z"),
  });

  assert.equal(copia.tipo, "copia-de-seguridad");
  assert.equal(copia.version, VERSION_COPIA);
  assert.equal(copia.generadaEn, "2026-12-25T23:00:00.000Z");

  assert.deepEqual(
    Object.keys(copia.datos),
    TABLAS_COPIA.map(([clave]) => clave)
  );

  assert.equal(copia.totales.gastos, 1);
  assert.equal(copia.totales.ingresos, 1);
  assert.equal(copia.totales.ahorros, 0);
  assert.equal(copia.totales.metasAhorro, 0);
  assert.deepEqual(copia.datos.metasAhorro, []);
  assert.deepEqual(copia.datos.ahorros, []);

  assert.deepEqual(copia.periodoGastos, {
    desde: "2026-12",
    hasta: "2026-12",
  });
});

test("armarCopia no copia el email de la cuenta ni de las personas", () => {
  const copia = armarCopia({
    cuenta: { id: 5, nombre: "Facu", email: "no@va.com" },
    personas: [{ id: 9, nombre: "Pau", email: "no@va.com" }],
    datos: {},
  });

  assert.deepEqual(copia.cuenta, { id: 5, nombre: "Facu" });
  assert.deepEqual(copia.personas, [{ id: 9, nombre: "Pau" }]);
  assert.equal(JSON.stringify(copia).includes("no@va.com"), false);
});
