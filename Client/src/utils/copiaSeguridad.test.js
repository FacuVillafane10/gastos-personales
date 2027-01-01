import { test } from "node:test";
import assert from "node:assert/strict";

import {
  nombreArchivoCopia,
  nombreMes,
  textoCopiaBajada,
} from "./copiaSeguridad.js";

test("nombreArchivoCopia usa la fecha del dispositivo", () => {
  assert.equal(
    nombreArchivoCopia(new Date(2026, 0, 5, 23, 59)),
    "copia-gastos-2026-01-05.json"
  );
});

test("nombreMes pasa AAAA-MM a texto", () => {
  assert.equal(nombreMes("2026-03"), "marzo 2026");
  assert.equal(nombreMes("2025-12"), "diciembre 2025");
});

test("textoCopiaBajada resume lo que bajó", () => {
  const texto = textoCopiaBajada({
    periodoGastos: { desde: "2025-11", hasta: "2026-12" },
    totales: {
      gastos: 1234,
      ingresos: 1,
      ahorros: 2,
      metasAhorro: 1,
      gastosFijos: 0,
    },
  });

  assert.match(texto, /1\.234 gastos de noviembre 2025 a diciembre 2026/);
  assert.match(texto, /1 ingreso,/);
  assert.match(texto, /2 movimientos de ahorro, 1 meta de ahorro/);
  assert.equal(texto.includes("gasto fijo"), false);
});

test("textoCopiaBajada con un solo mes y sin gastos", () => {
  assert.match(
    textoCopiaBajada({
      periodoGastos: { desde: "2026-12", hasta: "2026-12" },
      totales: { gastos: 1 },
    }),
    /1 gasto de diciembre 2026,/
  );

  assert.match(
    textoCopiaBajada({ periodoGastos: null, totales: {} }),
    /0 gastos, con tus orígenes/
  );
});
