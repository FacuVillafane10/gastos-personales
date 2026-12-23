import { test } from "node:test";
import assert from "node:assert/strict";

import { sesionVigente, versionDelToken } from "./sesion.js";

test("token sin sv (anterior al cambio) cuenta como versión 0", () => {
  assert.equal(versionDelToken({}), 0);
  assert.equal(versionDelToken(undefined), 0);
  assert.equal(sesionVigente({}, 0), true);
});

test("token viejo deja de valer después de cerrar sesión en todos", () => {
  assert.equal(sesionVigente({}, 1), false);
  assert.equal(sesionVigente({ sv: 0 }, 1), false);
});

test("token con la versión actual sigue valiendo", () => {
  assert.equal(sesionVigente({ sv: 3 }, 3), true);
  assert.equal(sesionVigente({ sv: 2 }, 3), false);
});

test("sv inválido en el token cuenta como 0", () => {
  assert.equal(versionDelToken({ sv: "3" }), 0);
  assert.equal(versionDelToken({ sv: -1 }), 0);
  assert.equal(versionDelToken({ sv: 1.5 }), 0);
  assert.equal(sesionVigente({ sv: "3" }, 3), false);
});

test("versión de la base vacía cuenta como 0; inválida no vale", () => {
  assert.equal(sesionVigente({}, null), true);
  assert.equal(sesionVigente({ sv: 0 }, undefined), true);
  assert.equal(sesionVigente({ sv: 0 }, "x"), false);
});
