// Pruebas de aislamiento de datos: nadie ve ni toca lo de otra cuenta
// o familia, y los miembros de una familia sí ven lo compartido.
//
// Corren contra una base PostgreSQL local y descartable (ver
// entorno.js). Sin PRUEBA_DATABASE_URL se saltean: el CI la define.
//
// Personas:
// - Ana: titular de una familia.
// - Marcos: miembro de la familia de Ana (y está usándola). También
//   tiene datos propios en su cuenta, que Ana no debe ver.
// - Beto y Carla: cuentas sueltas, sin relación con nadie.

import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";

import {
  URL_PRUEBA,
  crearTablas,
  prepararVariables,
  tokenDe,
} from "./entorno.js";
import {
  ANIO,
  MES,
  crearPersona,
  fotoDeCuenta,
  referenciasCruzadas,
  sembrarCuenta,
} from "./datos.js";

const PERIODO = `anio=${ANIO}&mes=${MES}`;

const gastoNuevo = {
  fecha: `${ANIO}-${MES}-15`,
  descripcion: "Intento de otra cuenta",
  monto: 10,
};

const movimientoNuevo = {
  fecha: `${ANIO}-${MES}-15`,
  descripcion: "Intento de otra cuenta",
  monto: 10,
};

describe(
  "Aislamiento de datos entre cuentas y familias",
  {
    skip: URL_PRUEBA
      ? false
      : "sin PRUEBA_DATABASE_URL (base local de prueba): corren en el CI",
  },
  () => {
    let pool;
    let servidor;
    let base;

    const personas = {};

    before(async () => {
      prepararVariables();

      ({ default: pool } = await import("../database/db.js"));

      const { ejecutarMigraciones } = await import(
        "../database/migraciones.js"
      );

      await crearTablas(pool, ejecutarMigraciones);

      const { default: app } = await import("../app.js");

      servidor = await new Promise((resolver) => {
        const s = app.listen(0, "127.0.0.1", () => resolver(s));
      });

      base = `http://127.0.0.1:${servidor.address().port}`;

      for (const [clave, nombre] of [
        ["ana", "Ana"],
        ["marcos", "Marcos"],
        ["beto", "Beto"],
        ["carla", "Carla"],
      ]) {
        const email = `${clave}@ejemplo.com`;
        const id = await crearPersona(pool, nombre, email);
        const marca = `DATOS-${clave.toUpperCase()}`;

        personas[clave] = {
          clave,
          nombre,
          id,
          email,
          marca,
          token: tokenDe(id),
          datos: await sembrarCuenta(pool, id, marca),
        };
      }

      // Cuenta cuyos datos usa cada persona
      for (const persona of Object.values(personas)) {
        persona.cuenta = persona;
      }

      const { ana, marcos } = personas;

      await pool.query(
        "INSERT INTO miembros_familia (usuario_id, cuenta_id) VALUES ($1, $2)",
        [marcos.id, ana.id]
      );

      await pool.query(
        "UPDATE usuarios SET cuenta_activa = $2 WHERE id = $1",
        [marcos.id, ana.id]
      );

      marcos.cuenta = ana;

      ana.miembros = [marcos.id];

      ana.invitaciones = [
        (
          await pool.query(
            `INSERT INTO invitaciones_familia (cuenta_id, email)
             VALUES ($1, 'invitada.por.ana@ejemplo.com') RETURNING id`,
            [ana.id]
          )
        ).rows[0].id,
      ];
    });

    after(async () => {
      if (servidor) {
        servidor.close();
        servidor.closeAllConnections();
      }

      await pool?.end();
    });

    // quien: persona (con su token), null (sin sesión) o { token }
    const pedir = async (quien, metodo, ruta, cuerpo) => {
      const headers = {};

      if (quien?.token) headers.Cookie = `session=${quien.token}`;

      if (cuerpo !== undefined) {
        headers["Content-Type"] = "application/json";
      }

      const respuesta = await fetch(base + ruta, {
        method: metodo,
        headers,
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      });

      const texto = await respuesta.text();

      let datos = null;

      try {
        datos = JSON.parse(texto);
      } catch {
        // respuesta vacía (204)
      }

      return { estado: respuesta.status, texto, datos };
    };

    const lecturas = (victima) => [
      "/api/auth/me",
      "/api/origenes",
      `/api/origenes/${victima.datos.origen}`,
      "/api/categorias",
      `/api/categorias/${victima.datos.categoria}`,
      `/api/gastos?origenId=${victima.datos.origen}&${PERIODO}`,
      `/api/gastos/vencimiento?origenId=${victima.datos.origen}&${PERIODO}`,
      "/api/gastos/categorias-sugeridas",
      "/api/gastos/cotizacion",
      `/api/ingresos?${PERIODO}`,
      `/api/ahorros?${PERIODO}`,
      `/api/resumen?${PERIODO}`,
      `/api/resumen/evolucion?${PERIODO}`,
      `/api/resumen/suscripciones?${PERIODO}`,
      "/api/reglas",
      "/api/gastos-fijos",
      "/api/papelera",
      "/api/familia",
      "/api/copia-seguridad",
    ];

    // Pedidos que intentan cambiar datos de la víctima. debeFallar: la
    // respuesta tiene que ser un error. revisar: la respuesta puede ser
    // 200, pero sin haber hecho nada.
    const escrituras = (atacante, victima) => {
      const d = victima.datos;
      const propio = atacante.cuenta.datos.origen;

      const lista = [
        {
          nombre: "crear un gasto en un origen ajeno",
          metodo: "POST",
          ruta: "/api/gastos/cambios",
          cuerpo: { origenId: d.origen, crear: [gastoNuevo] },
          debeFallar: true,
        },
        {
          nombre: "editar un gasto ajeno desde su origen",
          metodo: "POST",
          ruta: "/api/gastos/cambios",
          cuerpo: {
            origenId: d.origen,
            actualizar: [{ ...gastoNuevo, id: d.gasto }],
          },
          debeFallar: true,
        },
        {
          nombre: "editar un gasto ajeno desde un origen propio",
          metodo: "POST",
          ruta: "/api/gastos/cambios",
          cuerpo: {
            origenId: propio,
            actualizar: [{ ...gastoNuevo, id: d.gasto }],
          },
          debeFallar: true,
        },
        {
          nombre: "borrar un gasto ajeno desde su origen",
          metodo: "POST",
          ruta: "/api/gastos/cambios",
          cuerpo: { origenId: d.origen, eliminar: [d.gasto] },
          debeFallar: true,
        },
        {
          nombre: "borrar gastos ajenos desde un origen propio",
          metodo: "POST",
          ruta: "/api/gastos/cambios",
          cuerpo: {
            origenId: propio,
            eliminar: [d.gasto, d.gastoEnCuotas, d.gastoDelFijo],
          },
          revisar: (datos) => assert.equal(datos.eliminados, 0),
        },
        {
          nombre: "usar una categoría ajena en un gasto propio",
          metodo: "POST",
          ruta: "/api/gastos/cambios",
          cuerpo: {
            origenId: propio,
            crear: [{ ...gastoNuevo, categoriaId: d.categoria }],
          },
          debeFallar: true,
        },
        {
          nombre: "vincular un gasto propio a un gasto fijo ajeno",
          metodo: "POST",
          ruta: "/api/gastos/cambios",
          cuerpo: {
            origenId: propio,
            crear: [{ ...gastoNuevo, gastoFijoId: d.fijo }],
          },
        },
        {
          nombre: "borrar el vencimiento de un origen ajeno",
          metodo: "POST",
          ruta: "/api/gastos/cambios",
          cuerpo: {
            origenId: d.origen,
            vencimiento: { anio: ANIO, mes: MES, fecha: null },
          },
          debeFallar: true,
        },
        {
          nombre: "cargar cuotas siguientes en un origen ajeno",
          metodo: "POST",
          ruta: "/api/gastos/cuotas-siguientes",
          cuerpo: { origenId: d.origen, anio: ANIO, mes: MES },
          debeFallar: true,
        },
        {
          nombre: "cargar cuotas de un gasto ajeno desde un origen propio",
          metodo: "POST",
          ruta: "/api/gastos/cuotas-siguientes",
          cuerpo: {
            origenId: propio,
            anio: ANIO,
            mes: MES,
            ids: [d.gastoEnCuotas],
          },
          revisar: (datos) => assert.equal(datos.cuotasFuturas, 0),
        },
        {
          nombre: "editar un ingreso ajeno",
          metodo: "POST",
          ruta: "/api/ingresos/cambios",
          cuerpo: { actualizar: [{ ...movimientoNuevo, id: d.ingreso }] },
          debeFallar: true,
        },
        {
          nombre: "borrar un ingreso ajeno",
          metodo: "POST",
          ruta: "/api/ingresos/cambios",
          cuerpo: { eliminar: [d.ingreso] },
          revisar: (datos) => assert.equal(datos.eliminados, 0),
        },
        {
          nombre: "editar un ahorro ajeno",
          metodo: "POST",
          ruta: "/api/ahorros/cambios",
          cuerpo: {
            actualizar: [
              {
                ...movimientoNuevo,
                id: d.ahorro,
                tipo: "deposito",
                moneda: "ARS",
              },
            ],
          },
          debeFallar: true,
        },
        {
          nombre: "borrar un ahorro ajeno",
          metodo: "POST",
          ruta: "/api/ahorros/cambios",
          cuerpo: { eliminar: [d.ahorro] },
          revisar: (datos) => assert.equal(datos.eliminados, 0),
        },
        {
          nombre: "asignar un ahorro propio a una meta ajena",
          metodo: "POST",
          ruta: "/api/ahorros/cambios",
          cuerpo: {
            crear: [
              {
                ...movimientoNuevo,
                tipo: "deposito",
                moneda: "ARS",
                metaId: d.meta,
              },
            ],
          },
          debeFallar: true,
        },
        {
          nombre: "editar una meta ajena",
          metodo: "PUT",
          ruta: `/api/ahorros/metas/${d.meta}`,
          cuerpo: { nombre: "Intento", moneda: "ARS", montoObjetivo: 1 },
          debeFallar: true,
        },
        {
          nombre: "borrar una meta ajena",
          metodo: "DELETE",
          ruta: `/api/ahorros/metas/${d.meta}`,
          debeFallar: true,
        },
        {
          nombre: "renombrar un origen ajeno",
          metodo: "PUT",
          ruta: `/api/origenes/${d.origen}`,
          cuerpo: { nombre: "Intento", esTarjeta: false },
          debeFallar: true,
        },
        {
          nombre: "borrar un origen ajeno",
          metodo: "DELETE",
          ruta: `/api/origenes/${d.origen}`,
          debeFallar: true,
        },
        {
          nombre: "renombrar una categoría ajena",
          metodo: "PUT",
          ruta: `/api/categorias/${d.categoria}`,
          cuerpo: { nombre: "Intento" },
          debeFallar: true,
        },
        {
          nombre: "cambiar el presupuesto de una categoría ajena",
          metodo: "PUT",
          ruta: `/api/categorias/${d.categoria}/presupuesto`,
          cuerpo: { presupuesto: 1 },
          debeFallar: true,
        },
        {
          nombre: "borrar una categoría ajena",
          metodo: "DELETE",
          ruta: `/api/categorias/${d.categoria}`,
          debeFallar: true,
        },
        {
          nombre: "crear una regla con una categoría ajena",
          metodo: "POST",
          ruta: "/api/reglas",
          cuerpo: { patron: "INTENTO", categoriaId: d.categoria },
          debeFallar: true,
        },
        {
          nombre: "editar una regla ajena",
          metodo: "PUT",
          ruta: `/api/reglas/${d.regla}`,
          cuerpo: { patron: "INTENTO", nombre: "Intento" },
          debeFallar: true,
        },
        {
          nombre: "borrar una regla ajena",
          metodo: "DELETE",
          ruta: `/api/reglas/${d.regla}`,
          debeFallar: true,
        },
        {
          nombre: "editar un gasto fijo ajeno",
          metodo: "PUT",
          ruta: `/api/gastos-fijos/${d.fijo}`,
          cuerpo: { descripcion: "Intento", activo: false },
          debeFallar: true,
        },
        {
          nombre: "borrar un gasto fijo ajeno",
          metodo: "DELETE",
          ruta: `/api/gastos-fijos/${d.fijo}`,
          debeFallar: true,
        },
        {
          nombre: "restaurar un gasto ajeno de la papelera",
          metodo: "POST",
          ruta: `/api/papelera/gastos/${d.papelera}/restaurar`,
          debeFallar: true,
        },
        {
          nombre: "restaurar un origen ajeno de la papelera",
          metodo: "POST",
          ruta: `/api/papelera/origenes/${d.origenBorrado}/restaurar`,
          debeFallar: true,
        },
        {
          nombre: "restaurar una categoría ajena de la papelera",
          metodo: "POST",
          ruta: `/api/papelera/categorias/${d.categoriaBorrada}/restaurar`,
          debeFallar: true,
        },
        {
          nombre: "pasarse a la cuenta ajena",
          metodo: "PUT",
          ruta: "/api/familia/activa",
          cuerpo: { cuentaId: victima.id },
          debeFallar: true,
        },
      ];

      for (const miembro of victima.miembros ?? []) {
        lista.push({
          nombre: "sacar a un miembro de una familia ajena",
          metodo: "DELETE",
          ruta: `/api/familia/miembros/${miembro}`,
          debeFallar: true,
        });
      }

      for (const invitacion of victima.invitaciones ?? []) {
        lista.push({
          nombre: "borrar una invitación de una familia ajena",
          metodo: "DELETE",
          ruta: `/api/familia/invitaciones/${invitacion}`,
          debeFallar: true,
        });
      }

      return lista;
    };

    // Lo que no puede aparecer en ninguna respuesta del atacante: la
    // marca de los datos de la víctima y, si no son de la misma familia,
    // su mail.
    const prohibido = (atacante, victima) =>
      atacante.cuenta === victima || victima.cuenta === atacante
        ? [victima.marca]
        : [victima.marca, victima.email];

    const revisarLecturas = async (atacante, victima) => {
      for (const ruta of lecturas(victima)) {
        const { estado, texto, datos } = await pedir(
          atacante,
          "GET",
          ruta
        );

        assert.ok(
          estado < 500,
          `GET ${ruta} dio ${estado}: ${texto}`
        );

        for (const marca of prohibido(atacante, victima)) {
          assert.ok(
            !texto.includes(marca),
            `GET ${ruta} de ${atacante.nombre} muestra "${marca}" de ${victima.nombre}`
          );
        }

        if (ruta === "/api/gastos/cotizacion") {
          assert.notEqual(
            datos.cotizacion,
            victima.datos.cotizacion,
            "sugiere la cotización de otra cuenta"
          );
        }
      }

      // Control: el atacante sí ve lo suyo (las lecturas funcionan)
      const { texto } = await pedir(atacante, "GET", "/api/origenes");

      assert.ok(
        texto.includes(atacante.cuenta.marca),
        `${atacante.nombre} no ve sus propios orígenes`
      );
    };

    const revisarEscrituras = async (t, atacante, victima) => {
      for (const intento of escrituras(atacante, victima)) {
        await t.test(intento.nombre, async () => {
          const antes = await fotoDeCuenta(pool, victima.id);

          const { estado, texto, datos } = await pedir(
            atacante,
            intento.metodo,
            intento.ruta,
            intento.cuerpo
          );

          assert.ok(
            estado < 500,
            `${intento.metodo} ${intento.ruta} dio ${estado}: ${texto}`
          );

          if (intento.debeFallar) {
            assert.ok(
              estado >= 400,
              `${intento.metodo} ${intento.ruta} tendría que fallar y dio ${estado}: ${texto}`
            );
          } else {
            assert.ok(
              estado < 300,
              `${intento.metodo} ${intento.ruta} dio ${estado}: ${texto}`
            );

            intento.revisar?.(datos);
          }

          for (const marca of prohibido(atacante, victima)) {
            assert.ok(
              !texto.includes(marca),
              `la respuesta muestra "${marca}" de ${victima.nombre}`
            );
          }

          assert.deepEqual(
            await fotoDeCuenta(pool, victima.id),
            antes,
            `cambiaron datos de ${victima.nombre}`
          );

          assert.deepEqual(await referenciasCruzadas(pool), []);
        });
      }
    };

    const PARES = [
      ["beto", "ana", "cuenta suelta contra una familia"],
      ["carla", "beto", "dos cuentas sin relación"],
      ["marcos", "beto", "miembro de una familia contra una cuenta ajena"],
      ["ana", "marcos", "titular contra la cuenta propia de su miembro"],
    ];

    for (const [claveAtacante, claveVictima, descripcion] of PARES) {
      test(`Lectura (${descripcion}): ${claveAtacante} no ve datos de ${claveVictima}`, async () => {
        await revisarLecturas(
          personas[claveAtacante],
          personas[claveVictima]
        );
      });

      test(`Escritura (${descripcion}): ${claveAtacante} no cambia datos de ${claveVictima}`, async (t) => {
        await revisarEscrituras(
          t,
          personas[claveAtacante],
          personas[claveVictima]
        );

        // Después de todos los intentos, sigue sin ver nada ajeno
        await revisarLecturas(
          personas[claveAtacante],
          personas[claveVictima]
        );
      });
    }

    test("Sin sesión, con una sesión falsa o de alguien que no existe no se ve nada", async () => {
      const { ana } = personas;

      const falsos = [
        null,
        { token: "cualquier-cosa" },
        { token: tokenDe(ana.id, 0, "otra-clave") },
        { token: tokenDe(999999) },
      ];

      for (const quien of falsos) {
        for (const ruta of lecturas(ana)) {
          const { estado, texto } = await pedir(quien, "GET", ruta);

          assert.equal(estado, 401, `GET ${ruta} dio ${estado}`);
          assert.ok(!texto.includes(ana.marca));
        }
      }
    });

    test("La copia de seguridad trae solo la cuenta que se está usando, sin emails", async () => {
      const { ana, marcos, beto } = personas;

      const deMarcos = await pedir(marcos, "GET", "/api/copia-seguridad");

      assert.equal(deMarcos.estado, 200);
      assert.equal(deMarcos.datos.cuenta.id, ana.id);
      assert.ok(deMarcos.datos.totales.gastos > 0);
      assert.ok(deMarcos.datos.totales.metasAhorro > 0);
      assert.ok(deMarcos.texto.includes(ana.marca));
      assert.ok(!deMarcos.texto.includes(marcos.marca));
      assert.ok(!deMarcos.texto.includes(beto.marca));

      const deBeto = await pedir(beto, "GET", "/api/copia-seguridad");

      assert.equal(deBeto.estado, 200);
      assert.equal(deBeto.datos.cuenta.id, beto.id);
      assert.ok(deBeto.texto.includes(beto.marca));
      assert.ok(!deBeto.texto.includes(ana.marca));
      assert.ok(!deBeto.texto.includes(marcos.marca));

      for (const persona of Object.values(personas)) {
        assert.ok(!deMarcos.texto.includes(persona.email));
        assert.ok(!deBeto.texto.includes(persona.email));
      }
    });

    test("Marcos, miembro de la familia, ve y edita lo compartido", async () => {
      const { ana, marcos } = personas;

      const origenes = await pedir(marcos, "GET", "/api/origenes");

      assert.equal(origenes.estado, 200);
      assert.ok(origenes.texto.includes(ana.marca));
      assert.ok(!origenes.texto.includes(marcos.marca));

      const gastos = await pedir(
        marcos,
        "GET",
        `/api/gastos?origenId=${ana.datos.origen}&${PERIODO}`
      );

      assert.equal(gastos.estado, 200);
      assert.ok(
        gastos.datos.some((gasto) => gasto.id === ana.datos.gasto)
      );

      for (const ruta of [
        `/api/ingresos?${PERIODO}`,
        `/api/ahorros?${PERIODO}`,
        "/api/gastos-fijos",
        "/api/reglas",
        "/api/papelera",
      ]) {
        const { estado, texto } = await pedir(marcos, "GET", ruta);

        assert.equal(estado, 200, `GET ${ruta} dio ${estado}`);
        assert.ok(texto.includes(ana.marca), `GET ${ruta} no muestra lo de la familia`);
      }

      const edicion = await pedir(marcos, "POST", "/api/gastos/cambios", {
        origenId: ana.datos.origen,
        actualizar: [
          {
            id: ana.datos.gasto,
            fecha: `${ANIO}-${MES}-10`,
            descripcion: `Supermercado ${ana.marca} (editado)`,
            monto: 100,
          },
        ],
      });

      assert.equal(edicion.estado, 200, edicion.texto);

      const { rows } = await pool.query(
        "SELECT descripcion, actualizado_por FROM gastos WHERE id = $1",
        [ana.datos.gasto]
      );

      assert.equal(rows[0].descripcion, `Supermercado ${ana.marca} (editado)`);
      assert.equal(rows[0].actualizado_por, marcos.id);
    });

    test("Un miembro no puede invitar ni sacar gente de la familia", async () => {
      const { ana, marcos } = personas;

      const antes = await fotoDeCuenta(pool, ana.id);

      const invitar = await pedir(marcos, "POST", "/api/familia/invitaciones", {
        email: "otra@ejemplo.com",
      });

      assert.equal(invitar.estado, 403);

      const sacar = await pedir(
        marcos,
        "DELETE",
        `/api/familia/miembros/${marcos.id}`
      );

      assert.equal(sacar.estado, 403);

      const borrarInvitacion = await pedir(
        marcos,
        "DELETE",
        `/api/familia/invitaciones/${ana.invitaciones[0]}`
      );

      assert.equal(borrarInvitacion.estado, 403);

      // Tampoco ve los mails invitados (solo el titular)
      const familia = await pedir(marcos, "GET", "/api/familia");

      assert.deepEqual(familia.datos.invitaciones, []);

      assert.deepEqual(await fotoDeCuenta(pool, ana.id), antes);
    });

    test("Marcos puede volver a su cuenta y ahí no ve lo de la familia", async () => {
      const { ana, marcos } = personas;

      const aSuCuenta = await pedir(marcos, "PUT", "/api/familia/activa", {
        cuentaId: marcos.id,
      });

      assert.equal(aSuCuenta.estado, 204);

      const propios = await pedir(marcos, "GET", "/api/origenes");

      assert.ok(propios.texto.includes(marcos.marca));
      assert.ok(!propios.texto.includes(ana.marca));

      const aLaFamilia = await pedir(marcos, "PUT", "/api/familia/activa", {
        cuentaId: ana.id,
      });

      assert.equal(aLaFamilia.estado, 204);

      const compartidos = await pedir(marcos, "GET", "/api/origenes");

      assert.ok(compartidos.texto.includes(ana.marca));
    });

    test("Cerrar sesión en todos los dispositivos solo afecta a quien lo pide", async () => {
      const { ana, marcos, beto } = personas;

      const fotoAna = await fotoDeCuenta(pool, ana.id);
      const fotoMarcos = await fotoDeCuenta(pool, marcos.id);

      const cierre = await pedir(beto, "POST", "/api/auth/logout-todos");

      assert.ok(cierre.estado < 300, cierre.texto);

      assert.deepEqual(await fotoDeCuenta(pool, ana.id), fotoAna);
      assert.deepEqual(await fotoDeCuenta(pool, marcos.id), fotoMarcos);

      // El token viejo de Beto ya no vale; los de Ana y Marcos sí
      assert.equal((await pedir(beto, "GET", "/api/origenes")).estado, 401);
      assert.equal((await pedir(ana, "GET", "/api/origenes")).estado, 200);
      assert.equal((await pedir(marcos, "GET", "/api/origenes")).estado, 200);

      const { rows } = await pool.query(
        "SELECT sesion_version FROM usuarios WHERE id = $1",
        [beto.id]
      );

      beto.token = tokenDe(beto.id, rows[0].sesion_version);

      assert.equal((await pedir(beto, "GET", "/api/origenes")).estado, 200);
    });

    test("Al sacar a Marcos de la familia, deja de ver los datos de Ana", async () => {
      const { ana, marcos } = personas;

      const sacar = await pedir(
        ana,
        "DELETE",
        `/api/familia/miembros/${marcos.id}`
      );

      assert.equal(sacar.estado, 204);

      marcos.cuenta = marcos;

      // Con el mismo token, ahora ve solo lo suyo
      await revisarLecturas(marcos, ana);

      const volver = await pedir(marcos, "PUT", "/api/familia/activa", {
        cuentaId: ana.id,
      });

      assert.equal(volver.estado, 404);

      await revisarLecturas(marcos, ana);
    });

    test("Ninguna fila apunta a datos de otra cuenta", async () => {
      assert.deepEqual(await referenciasCruzadas(pool), []);
    });
  }
);
