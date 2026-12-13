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
-- ni se copia ningún dato. Cada persona es titular de su propia cuenta
-- y puede ser miembro de otras familias; cuenta_activa guarda cuál está
-- usando (vacía = la suya).

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS cuenta_activa INTEGER;

CREATE TABLE IF NOT EXISTS miembros_familia (
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  cuenta_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  creado_en  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (usuario_id, cuenta_id),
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
