import test from "node:test";
import assert from "node:assert/strict";

import {
  obtenerCotizacionesReferencia,
  reiniciarCache,
} from "./cotizacion.service.js";

const datos = [
  { casa: "oficial", venta: 1405.5, fechaActualizacion: "2026-12-18T15:00:00Z" },
  { casa: "blue", venta: 1500 },
  { casa: "bolsa", venta: "1420.255" },
  { casa: "tarjeta", venta: 1827.15 },
  { casa: "cripto", venta: 1430 },
];

const respuesta = (cuerpo, ok = true, status = 200) => ({
  ok,
  status,
  json: async () => cuerpo,
});

test("toma oficial, MEP y tarjeta y redondea a 2 decimales", async () => {
  reiniciarCache();

  const referencias = await obtenerCotizacionesReferencia({
    fetchFn: async () => respuesta(datos),
  });

  assert.deepEqual(
    referencias.map((r) => [r.casa, r.nombre, r.venta]),
    [
      ["oficial", "Oficial", 1405.5],
      ["bolsa", "MEP", 1420.26],
      ["tarjeta", "Tarjeta", 1827.15],
    ]
  );
});

test("usa la copia guardada hasta que pasan 10 minutos", async () => {
  reiniciarCache();

  let pedidos = 0;

  let ahora = 1_000;

  const opciones = {
    fetchFn: async () => {
      pedidos++;

      return respuesta(datos);
    },
    ahora: () => ahora,
  };

  await obtenerCotizacionesReferencia(opciones);
  await obtenerCotizacionesReferencia(opciones);

  assert.equal(pedidos, 1);

  ahora += 11 * 60 * 1000;

  await obtenerCotizacionesReferencia(opciones);

  assert.equal(pedidos, 2);
});

test("falla con un mensaje claro si el servicio no responde bien", async () => {
  reiniciarCache();

  await assert.rejects(
    obtenerCotizacionesReferencia({
      fetchFn: async () => respuesta(null, false, 503),
    }),
    /503/
  );

  await assert.rejects(
    obtenerCotizacionesReferencia({
      fetchFn: async () => respuesta([{ casa: "otra", venta: 1 }]),
    }),
    /no devolvió valores/
  );
});
