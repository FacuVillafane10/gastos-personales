import test from "node:test";
import assert from "node:assert/strict";

import { crearCache } from "./cache.js";

// Pedido que se resuelve a mano
const pedidoManual = () => {
  let resolver;
  let rechazar;
  let veces = 0;

  const promesa = new Promise((si, no) => {
    resolver = si;
    rechazar = no;
  });

  return {
    pedir: () => {
      veces += 1;
      return promesa;
    },
    resolver,
    rechazar,
    veces: () => veces,
  };
};

test("mientras vale, no se vuelve a pedir; vencida, sí", async () => {
  let momento = 0;
  let pedidos = 0;
  const cache = crearCache({ ahora: () => momento });
  const pedir = async () => ++pedidos;

  assert.equal(await cache.obtener("a", pedir, 100), 1);
  momento = 99;
  assert.equal(await cache.obtener("a", pedir, 100), 1);
  momento = 100;
  assert.equal(await cache.obtener("a", pedir, 100), 2);
});

test("actualizar pide siempre", async () => {
  let pedidos = 0;
  const cache = crearCache();
  const pedir = async () => ++pedidos;

  await cache.actualizar("a", pedir);
  await cache.actualizar("a", pedir);

  assert.equal(pedidos, 2);
  assert.equal(cache.leer("a"), 2);
});

test("dos pedidos iguales a la vez se resuelven con uno", async () => {
  const cache = crearCache();
  const manual = pedidoManual();

  const uno = cache.obtener("a", manual.pedir);
  const dos = cache.actualizar("a", manual.pedir);

  manual.resolver("ok");

  assert.deepEqual(await Promise.all([uno, dos]), ["ok", "ok"]);
  assert.equal(manual.veces(), 1);
});

test("una respuesta anterior a un cambio no queda guardada", async () => {
  const cache = crearCache();
  const viejo = pedidoManual();
  const nuevo = pedidoManual();

  const pedidoViejo = cache.actualizar("a", viejo.pedir);

  cache.vaciar();

  // Después del cambio no se reutiliza el pedido que ya estaba en curso
  const pedidoNuevo = cache.actualizar("a", nuevo.pedir);

  nuevo.resolver("nuevo");
  await pedidoNuevo;

  viejo.resolver("viejo");
  assert.equal(await pedidoViejo, "viejo");

  assert.equal(cache.leer("a"), "nuevo");
});

test("si falla no se guarda y se puede volver a pedir", async () => {
  const cache = crearCache();

  await assert.rejects(
    cache.obtener("a", async () => {
      throw new Error("sin conexión");
    })
  );

  assert.equal(cache.leer("a"), null);
  assert.equal(await cache.obtener("a", async () => "ok"), "ok");
});

test("leer no devuelve algo más viejo que la edad máxima", async () => {
  let momento = 0;
  const cache = crearCache({ ahora: () => momento });

  await cache.actualizar("a", async () => "ok");
  momento = 1000;

  assert.equal(cache.leer("a", 1001), "ok");
  assert.equal(cache.leer("a", 1000), null);
});
