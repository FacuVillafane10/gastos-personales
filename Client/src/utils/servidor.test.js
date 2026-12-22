import test from "node:test";
import assert from "node:assert/strict";

import {
  crearSeguimiento,
  despertarServidor,
} from "./servidor.js";

// Reloj de mentira: guarda los temporizadores y los dispara a mano.
const crearReloj = () => {
  let ahora = 0;
  let siguienteId = 1;
  const pendientes = new Map();

  return {
    programar: (fn, ms) => {
      const id = siguienteId++;
      pendientes.set(id, { fn, en: ahora + ms });
      return id;
    },
    cancelar: (id) => pendientes.delete(id),
    avanzar: (ms) => {
      ahora += ms;

      for (const [id, { fn, en }] of [...pendientes]) {
        if (en <= ahora) {
          pendientes.delete(id);
          fn();
        }
      }
    },
  };
};

const nuevoSeguimiento = () => {
  const reloj = crearReloj();
  const seguimiento = crearSeguimiento({
    demoraMs: 5000,
    programar: reloj.programar,
    cancelar: reloj.cancelar,
  });

  return { reloj, seguimiento };
};

test("un pedido que termina antes de 5 s no muestra el aviso", () => {
  const { reloj, seguimiento } = nuevoSeguimiento();

  const terminar = seguimiento.empezar();
  reloj.avanzar(4999);
  terminar();
  reloj.avanzar(10000);

  assert.equal(seguimiento.hayPedidosLentos(), false);
});

test("un pedido que pasa los 5 s muestra el aviso hasta que termina", () => {
  const { reloj, seguimiento } = nuevoSeguimiento();

  const terminar = seguimiento.empezar();
  reloj.avanzar(5000);
  assert.equal(seguimiento.hayPedidosLentos(), true);

  terminar();
  assert.equal(seguimiento.hayPedidosLentos(), false);
});

test("con varios pedidos lentos, el aviso sigue hasta que termina el último", () => {
  const { reloj, seguimiento } = nuevoSeguimiento();

  const terminarA = seguimiento.empezar();
  const terminarB = seguimiento.empezar();
  reloj.avanzar(6000);

  terminarA();
  assert.equal(seguimiento.hayPedidosLentos(), true);

  terminarB();
  assert.equal(seguimiento.hayPedidosLentos(), false);
});

test("terminar dos veces el mismo pedido no descuenta de más", () => {
  const { reloj, seguimiento } = nuevoSeguimiento();

  const terminarA = seguimiento.empezar();
  const terminarB = seguimiento.empezar();
  reloj.avanzar(6000);

  terminarA();
  terminarA();

  assert.equal(seguimiento.hayPedidosLentos(), true);

  terminarB();
  assert.equal(seguimiento.hayPedidosLentos(), false);
});

test("avisa a los suscriptos cuando aparece y cuando se va el aviso", () => {
  const { reloj, seguimiento } = nuevoSeguimiento();
  let avisos = 0;

  const desuscribir = seguimiento.suscribir(() => {
    avisos += 1;
  });

  const terminar = seguimiento.empezar();
  reloj.avanzar(5000);
  terminar();

  assert.equal(avisos, 2);

  desuscribir();
  const terminarOtro = seguimiento.empezar();
  reloj.avanzar(5000);
  terminarOtro();

  assert.equal(avisos, 2);
});

test("despertarServidor pide /despertar de la API sin cookie", async () => {
  const pedidos = [];

  await despertarServidor("/api", async (url, opciones) => {
    pedidos.push({ url, opciones });
  });

  assert.equal(pedidos.length, 1);
  assert.equal(pedidos[0].url, "/api/despertar");
  assert.equal(pedidos[0].opciones.credentials, "omit");
});

test("despertarServidor no duplica la barra final", async () => {
  const urls = [];

  await despertarServidor("http://localhost:3000/api/", async (url) => {
    urls.push(url);
  });

  assert.deepEqual(urls, [
    "http://localhost:3000/api/despertar",
  ]);
});

test("despertarServidor ignora los errores de red", async () => {
  await assert.doesNotReject(
    despertarServidor("/api", async () => {
      throw new TypeError("Failed to fetch");
    })
  );
});

test("despertarServidor no hace nada sin dirección de la API", async () => {
  let llamado = false;

  await despertarServidor(undefined, async () => {
    llamado = true;
  });

  assert.equal(llamado, false);
});
