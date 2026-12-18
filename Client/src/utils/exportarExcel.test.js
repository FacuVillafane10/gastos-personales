import { test } from "node:test";
import assert from "node:assert/strict";

import { unzipSync, strFromU8 } from "fflate";

import {
  armarArchivosXlsx,
  armarHojaXml,
  armarXlsx,
  escaparXml,
  fechaASerial,
  filasDeGastos,
  filasMesCompleto,
  nombreArchivoExcel,
  nombreHojaValido,
  textoCuota,
} from "./exportarExcel.js";

const categorias = [
  { id: 1, nombre: "Supermercado" },
  { id: 2, nombre: "Suscripción" },
];

test("filasDeGastos arma una fila por gasto", () => {
  const filas = filasDeGastos({
    gastos: [
      {
        fecha: "2026-12-04",
        descripcion: "  Cafés ",
        categoriaId: 1,
        cuotaActual: "",
        cuotasTotales: "",
        monto: 15230.5,
      },
      {
        fecha: "2026-12-10",
        descripcion: "Heladera",
        categoriaId: 99,
        cuotaActual: 3,
        cuotasTotales: 12,
        monto: "45000",
      },
    ],
    categorias,
    nombreOrigen: "Visa Galicia",
  });

  assert.deepEqual(filas, [
    {
      fecha: "2026-12-04",
      descripcion: "Cafés",
      categoria: "Supermercado",
      origen: "Visa Galicia",
      cuota: "",
      monto: 15230.5,
    },
    {
      fecha: "2026-12-10",
      descripcion: "Heladera",
      categoria: "",
      origen: "Visa Galicia",
      cuota: "3 de 12",
      monto: 45000,
    },
  ]);
});

test("filasMesCompleto agrupa por origen y ordena por fecha", () => {
  const filas = filasMesCompleto({
    grupos: [
      {
        origen: { id: 1, nombre: "Visa" },
        gastos: [
          {
            fecha: "2026-12-13T03:00:00.000Z",
            descripcion: "Heladera",
            categoria_id: null,
            cuota_actual: 3,
            cuotas_totales: 12,
            monto: 45000,
          },
          {
            fecha: "2026-12-02T03:00:00.000Z",
            descripcion: "Nafta",
            categoria_id: 2,
            cuota_actual: null,
            cuotas_totales: null,
            monto: 30000,
          },
        ],
      },
      { origen: { id: 2, nombre: "Sin gastos" }, gastos: [] },
      {
        origen: { id: 3, nombre: "Efectivo" },
        gastos: [
          {
            fecha: "2026-12-02",
            descripcion: "Verdulería",
            categoria_id: 1,
            monto: "5200.5",
          },
        ],
      },
    ],
    categorias,
  });

  assert.deepEqual(
    filas.map((fila) => [
      fila.fecha,
      fila.descripcion,
      fila.categoria,
      fila.origen,
      fila.cuota,
      fila.monto,
    ]),
    [
      ["2026-12-02", "Verdulería", "Supermercado", "Efectivo", "", 5200.5],
      ["2026-12-02", "Nafta", "Suscripción", "Visa", "", 30000],
      ["2026-12-13", "Heladera", "", "Visa", "3 de 12", 45000],
    ]
  );
});

test("fechaASerial usa el número de serie de Excel", () => {
  assert.equal(fechaASerial("1900-03-01"), 61);
  assert.equal(fechaASerial("2026-12-13"), 46369);
  assert.equal(fechaASerial("2026-12-13T03:00:00.000Z"), 46369);
  assert.equal(fechaASerial("2026-02-30"), null);
  assert.equal(fechaASerial(""), null);
  assert.equal(fechaASerial(null), null);
});

test("textoCuota", () => {
  assert.equal(textoCuota(1, 3), "1 de 3");
  assert.equal(textoCuota("2", "6"), "2 de 6");
  assert.equal(textoCuota("", ""), "");
  assert.equal(textoCuota(null, null), "");
  assert.equal(textoCuota(0, 3), "");
});

test("escaparXml escapa y saca caracteres inválidos", () => {
  assert.equal(
    escaparXml('A&B <c> "d"'),
    "A&amp;B &lt;c&gt; &quot;d&quot;"
  );
  assert.equal(escaparXml("ok\u0001\u0008"), "ok");
  assert.equal(escaparXml("emoji 🍕"), "emoji 🍕");
  assert.equal(escaparXml("suelto \uD83C fin"), "suelto  fin");
  assert.equal(escaparXml(null), "");
});

test("la hoja tiene fecha y monto como número y textos con acentos", () => {
  const xml = armarHojaXml([
    {
      fecha: "2026-12-13",
      descripcion: "Cafés & más",
      categoria: "Suscripción",
      origen: "Naranja",
      cuota: "3 de 6",
      monto: 1234.5,
    },
    {
      fecha: "",
      descripcion: "Sin fecha",
      categoria: "",
      origen: "",
      cuota: "",
      monto: null,
    },
  ]);

  assert.ok(xml.includes('<t xml:space="preserve">Descripción</t>'));
  assert.ok(xml.includes('<c r="A2" s="2"><v>46369</v></c>'));
  assert.ok(xml.includes("Cafés &amp; más"));
  assert.ok(xml.includes('<t xml:space="preserve">Suscripción</t>'));
  assert.ok(xml.includes('<t xml:space="preserve">3 de 6</t>'));
  assert.ok(xml.includes('<c r="F2" s="3"><v>1234.5</v></c>'));
  // La fila sin fecha ni monto no tiene esas celdas
  assert.ok(!xml.includes('r="A3"'));
  assert.ok(!xml.includes('r="F3"'));
  assert.ok(xml.includes('<c r="B3" t="inlineStr">'));
});

test("nombreHojaValido", () => {
  assert.equal(nombreHojaValido("Diciembre 2026"), "Diciembre 2026");
  assert.equal(nombreHojaValido("Visa [Facu]: 12/2026"), "Visa Facu 12 2026");
  assert.equal(nombreHojaValido("x".repeat(40)).length, 31);
  assert.equal(nombreHojaValido(""), "Gastos");
});

test("armarXlsx genera un zip con los archivos del libro", async () => {
  const filas = [
    {
      fecha: "2026-12-01",
      descripcion: "Café",
      categoria: "Comida",
      origen: "Efectivo",
      cuota: "",
      monto: 100,
    },
  ];

  const bytes = await armarXlsx({ filas, nombreHoja: "Diciembre 2026" });

  const archivos = unzipSync(bytes);

  assert.deepEqual(
    Object.keys(archivos).sort(),
    Object.keys(armarArchivosXlsx({ filas, nombreHoja: "x" })).sort()
  );

  assert.ok(
    strFromU8(archivos["xl/workbook.xml"]).includes(
      'name="Diciembre 2026"'
    )
  );
  assert.ok(
    strFromU8(archivos["xl/worksheets/sheet1.xml"]).includes("Café")
  );
});

test("nombreArchivoExcel", () => {
  assert.equal(nombreArchivoExcel("", 2026, 12), "gastos-2026-12.xlsx");
  assert.equal(
    nombreArchivoExcel("Mastercard Nación (Facu)", 2027, 3),
    "gastos-mastercard-nacion-facu-2027-03.xlsx"
  );
});

test("filasMesCompleto ordena orígenes sin importar acentos ni mayúsculas", () => {
  const grupo = (nombre) => ({
    origen: { nombre },
    gastos: [{ fecha: "2026-12-01", descripcion: nombre, monto: 1 }],
  });

  const filas = filasMesCompleto({
    grupos: [grupo("Visa"), grupo("ámbar"), grupo("Banco")],
    categorias,
  });

  assert.deepEqual(
    filas.map((fila) => fila.origen),
    ["ámbar", "Banco", "Visa"]
  );
});

test("los gastos en dólares suman Monto USD y Cotización", () => {
  const filas = filasDeGastos({
    gastos: [
      {
        fecha: "2026-12-04",
        descripcion: "Netflix",
        monto: 21594.5,
        enUsd: true,
        montoUsd: 15.99,
        cotizacion: 1350.5,
      },
      { fecha: "2026-12-05", descripcion: "Súper", monto: 700 },
    ],
    categorias,
  });

  assert.equal(filas[0].monto, 21594.5);
  assert.equal(filas[0].montoUsd, 15.99);
  assert.equal(filas[0].cotizacion, 1350.5);

  // un gasto en pesos no lleva esas columnas
  assert.equal("montoUsd" in filas[1], false);
});

test("filasMesCompleto conserva los dólares de la API", () => {
  const filas = filasMesCompleto({
    grupos: [
      {
        origen: { nombre: "Visa" },
        gastos: [
          {
            fecha: "2026-12-04",
            descripcion: "Spotify",
            monto: "14041.54",
            monto_usd: "9.99",
            cotizacion: "1405.56",
          },
        ],
      },
    ],
    categorias,
  });

  assert.equal(filas[0].montoUsd, 9.99);
  assert.equal(filas[0].cotizacion, 1405.56);
});

test("la hoja escribe los dólares en las columnas G y H", () => {
  const xml = armarHojaXml([
    {
      fecha: "2026-12-04",
      descripcion: "Netflix",
      categoria: "",
      origen: "Visa",
      cuota: "",
      monto: 21594.5,
      montoUsd: 15.99,
      cotizacion: 1350.5,
    },
    {
      fecha: "2026-12-05",
      descripcion: "Súper",
      categoria: "",
      origen: "Visa",
      cuota: "",
      monto: 700,
    },
  ]);

  assert.match(xml, /<c r="G2" s="4"><v>15.99<\/v><\/c>/);
  assert.match(xml, /<c r="H2" s="3"><v>1350.5<\/v><\/c>/);
  assert.doesNotMatch(xml, /r="G3"/);
});
