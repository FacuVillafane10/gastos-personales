-- Login solo con Google: columna para la cuenta de Google vinculada.
-- El servidor la agrega solo al arrancar (database/migraciones.js); este
-- archivo es el mismo cambio para correrlo a mano si hiciera falta.
-- Solo agrega una columna vacía: no modifica ni borra datos.

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS google_sub VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS ux_usuarios_google_sub
  ON usuarios (google_sub);

-- Familias (varias cuentas de Google comparten los mismos gastos).
-- Los datos siguen guardados con el usuario_id del titular: no se mueve
-- ni se copia ningún dato. Quien no está en miembros_familia es titular
-- de su propia familia.

CREATE TABLE IF NOT EXISTS miembros_familia (
  usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  cuenta_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  creado_en  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (usuario_id <> cuenta_id)
);

CREATE INDEX IF NOT EXISTS idx_miembros_familia_cuenta
  ON miembros_familia(cuenta_id);

CREATE TABLE IF NOT EXISTS invitaciones_familia (
  id         SERIAL PRIMARY KEY,
  cuenta_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  email      VARCHAR(255) NOT NULL,
  creado_en  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (cuenta_id, email)
);
