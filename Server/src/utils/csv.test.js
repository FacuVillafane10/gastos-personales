import test from "node:test";
import assert from "node:assert/strict";

import { armarCsv, celdaCsv, importeCsv } from "./csv.js";

test("escapa separador, comillas y saltos de línea", () => {
  assert.equal(celdaCsv("a;b"), '"a;b"');
  assert.equal(celdaCsv('dijo "hola"'), '"dijo ""hola"""');
  assert.equal(celdaCsv("uno\ndos"), '"uno\ndos"');
});

test("neutraliza fórmulas de Excel en los textos", () => {
  assert.equal(celdaCsv("=SUMA(A1)"), "'=SUMA(A1)");
  assert.equal(celdaCsv("@cmd"), "'@cmd");
  assert.equal(celdaCsv("+54 351"), "'+54 351");
});

test("los importes usan coma decimal y no se tocan como texto", () => {
  assert.equal(importeCsv("1234.50"), "1234,50");
  assert.equal(importeCsv("-10.00"), "-10,00");
  assert.equal(celdaCsv("-10,00", { texto: false }), "-10,00");
});

test("arma el archivo con BOM, separador ; y CRLF", () => {
  const csv = armarCsv(
    ["Fecha", "Monto"],
    [["01/12/2026", { valor: "10,50", texto: false }]]
  );

  assert.equal(
    csv,
    "\uFEFFFecha;Monto\r\n01/12/2026;10,50\r\n"
  );
});
