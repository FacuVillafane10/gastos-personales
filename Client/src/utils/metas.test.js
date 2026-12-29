import { test } from "node:test";
import assert from "node:assert/strict";

import {
  armarMesObjetivo,
  partesMesObjetivo,
  textoMesObjetivo,
  textosMeta,
} from "./metas.js";

// Formato simple para no depender del Intl del entorno
const pesos = (monto) => `$${monto}`;

const enCurso = {
  estado: "en_curso",
  falta: 1400000,
  fechaObjetivo: "2027-07-01",
  mesesRestantes: 8,
  porMes: 187500,
  esteMes: 0,
  faltaEsteMes: 187500,
};

test("mes objetivo: texto, partes y armado", () => {
  assert.equal(textoMesObjetivo("2027-07-01"), "julio 2027");
  assert.equal(textoMesObjetivo(null), "");
  assert.deepEqual(partesMesObjetivo("2027-07-01"), { anio: "2027", mes: "7" });
  assert.deepEqual(partesMesObjetivo(null), { anio: "", mes: "" });
  assert.equal(armarMesObjetivo("2027", "7"), "2027-07");
  assert.equal(armarMesObjetivo("2027", ""), "");
  assert.equal(armarMesObjetivo("", "7"), "");
});

test("en curso: cuánto por mes y cuánto falta este mes", () => {
  assert.deepEqual(textosMeta(enCurso, pesos), {
    principal: "Guardá $187500 por mes hasta julio 2027",
    secundaria: "Este mes te faltan $187500",
  });

  assert.equal(
    textosMeta({ ...enCurso, esteMes: 100000, faltaEsteMes: 87500 }, pesos)
      .secundaria,
    "Este mes llevás $100000: te faltan $87500"
  );

  assert.equal(
    textosMeta({ ...enCurso, esteMes: 200000, faltaEsteMes: 0 }, pesos)
      .secundaria,
    "Lo de este mes ya está"
  );

  assert.equal(
    textosMeta({ ...enCurso, mesesRestantes: 1 }, pesos).principal,
    "Guardá $187500 este mes para llegar"
  );
});

test("cumplida, sin fecha y vencida", () => {
  assert.equal(
    textosMeta({ estado: "cumplida", falta: 0 }, pesos).principal,
    "¡Llegaste a la meta!"
  );

  assert.equal(
    textosMeta({ estado: "sin_fecha", falta: 900 }, pesos).principal,
    "Faltan $900"
  );

  assert.deepEqual(
    textosMeta(
      { estado: "vencida", falta: 500000, fechaObjetivo: "2026-10-01" },
      pesos
    ),
    {
      principal: "Faltan $500000 y octubre 2026 ya pasó",
      secundaria: "Editala para ponerle otra fecha",
    }
  );
});
