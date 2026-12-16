import { test } from "node:test";
import assert from "node:assert/strict";

import {
  armarCsvGastos,
  cuotaParaCsv,
  fechaParaCsv,
  montoParaCsv,
  nombreArchivoCsv,
} from "./exportarCsv.js";

const categorias = [
  { id: 1, nombre: "Supermercado" },
  { id: 2, nombre: "Servicios" },
];

test("arma el CSV con BOM, punto y coma y CRLF", () => {
  const csv = armarCsvGastos({
    gastos: [
      {
        fecha: "2026-12-04",
        descripcion: "Super Mami",
        categoriaId: 1,
        cuotaActual: "",
        cuotasTotales: "",
        monto: 15230.5,
      },
      {
        fecha: "2026-12-10",
        descripcion: "Heladera",
        categoriaId: null,
        cuotaActual: 3,
        cuotasTotales: 12,
        monto: 45000,
      },
    ],
    categorias,
    nombreOrigen: "Visa Galicia",
  });

  assert.equal(
    csv,
    "\uFEFF" +
      "Fecha;Descripción;Categoría;Origen;Cuota;Monto\r\n" +
      "04/12/2026;Super Mami;Supermercado;Visa Galicia;;15230,50\r\n" +
      "10/12/2026;Heladera;;Visa Galicia;3 de 12;45000,00\r\n"
  );
});

test("sin gastos deja solo los encabezados", () => {
  assert.equal(
    armarCsvGastos({ gastos: [], nombreOrigen: "Efectivo" }),
    "\uFEFFFecha;Descripción;Categoría;Origen;Cuota;Monto\r\n"
  );
});

test("pone entre comillas lo que tiene ; comillas o saltos", () => {
  const csv = armarCsvGastos({
    gastos: [
      {
        fecha: "2026-12-01",
        descripcion: 'Kiosco "El Pibe"; varios',
        categoriaId: 2,
        monto: 100,
      },
    ],
    categorias,
    nombreOrigen: "Efectivo",
  });

  assert.match(
    csv,
    /01\/12\/2026;"Kiosco ""El Pibe""; varios";Servicios;Efectivo;;100,00/
  );
});

test("evita que Excel tome una descripción como fórmula", () => {
  const csv = armarCsvGastos({
    gastos: [
      { fecha: "2026-12-01", descripcion: "=HYPERLINK(1)", monto: 1 },
      { fecha: "2026-12-01", descripcion: "-Devolución", monto: 1 },
      { fecha: "2026-12-01", descripcion: "@algo", monto: 1 },
    ],
    nombreOrigen: "+Tarjeta",
  });

  assert.ok(csv.includes(";'=HYPERLINK(1);"));
  assert.ok(csv.includes(";'-Devolución;"));
  assert.ok(csv.includes(";'@algo;"));
  assert.ok(csv.includes(";'+Tarjeta;"));
});

test("categoría que ya no existe queda vacía", () => {
  const csv = armarCsvGastos({
    gastos: [
      { fecha: "2026-12-01", descripcion: "X", categoriaId: 99, monto: 1 },
    ],
    categorias,
  });

  assert.ok(csv.endsWith("01/12/2026;X;;;;1,00\r\n"));
});

test("fechaParaCsv", () => {
  assert.equal(fechaParaCsv("2026-01-31"), "31/01/2026");
  assert.equal(fechaParaCsv("2026-01-31T03:00:00.000Z"), "31/01/2026");
  assert.equal(fechaParaCsv(""), "");
  assert.equal(fechaParaCsv(null), "");
});

test("montoParaCsv usa coma decimal y sin miles", () => {
  assert.equal(montoParaCsv(1234567.891), "1234567,89");
  assert.equal(montoParaCsv("99.9"), "99,90");
  assert.equal(montoParaCsv(0), "0,00");
  assert.equal(montoParaCsv("abc"), "");
});

test("cuotaParaCsv no usa barra", () => {
  assert.equal(cuotaParaCsv(1, 3), "1 de 3");
  assert.equal(cuotaParaCsv("2", "6"), "2 de 6");
  assert.equal(cuotaParaCsv("", ""), "");
  assert.equal(cuotaParaCsv(null, null), "");
  assert.equal(cuotaParaCsv(0, 3), "");
});

test("nombreArchivoCsv saca acentos y espacios", () => {
  assert.equal(
    nombreArchivoCsv("Visa Galicia", 2026, 12),
    "gastos-visa-galicia-2026-12.csv"
  );
  assert.equal(
    nombreArchivoCsv("Mastercard Nación (Facu)", 2027, 3),
    "gastos-mastercard-nacion-facu-2027-03.csv"
  );
  assert.equal(nombreArchivoCsv("", 2026, 1), "gastos-2026-01.csv");
});
