import pool from "../database/db.js";

const COLUMNAS = `
  id,
  nombre,
  email,
  activo,
  google_sub
`;

export const buscarUsuarioPorId = async (id) => {
  const { rows } = await pool.query(
    `
      SELECT
        id,
        nombre,
        email,
        activo
      FROM usuarios
      WHERE id = $1
      LIMIT 1
    `,
    [id]
  );

  return rows[0] || null;
};

// Cuenta ya vinculada a esa cuenta de Google.
export const buscarUsuarioPorGoogle = async (googleSub) => {
  const { rows } = await pool.query(
    `
      SELECT ${COLUMNAS}
      FROM usuarios
      WHERE google_sub = $1
      LIMIT 1
    `,
    [googleSub]
  );

  return rows[0] || null;
};

export const buscarUsuarioPorEmail = async (email) => {
  const { rows } = await pool.query(
    `
      SELECT ${COLUMNAS}
      FROM usuarios
      WHERE LOWER(email) = $1
      LIMIT 1
    `,
    [email]
  );

  return rows[0] || null;
};

// Vincula una cuenta existente (de las de email y contraseña) con su
// cuenta de Google. Solo si todavía no tiene otra vinculada.
export const vincularGoogle = async (id, googleSub) => {
  const { rows } = await pool.query(
    `
      UPDATE usuarios
      SET google_sub = $2
      WHERE id = $1
        AND google_sub IS NULL
      RETURNING ${COLUMNAS}
    `,
    [id, googleSub]
  );

  return rows[0] || null;
};

// Cuenta nueva creada desde Google. password_hash queda con un valor
// que no es una contraseña (ya no se ingresa con contraseña).
export const crearUsuarioGoogle = async ({
  nombre,
  email,
  googleSub,
}) => {
  const { rows } = await pool.query(
    `
      INSERT INTO usuarios (
        nombre,
        email,
        password_hash,
        activo,
        google_sub
      )
      VALUES ($1, $2, 'google', TRUE, $3)
      RETURNING ${COLUMNAS}
    `,
    [nombre, email, googleSub]
  );

  return rows[0];
};
