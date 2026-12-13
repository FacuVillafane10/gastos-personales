import {
  ingresarConGoogle,
  obtenerUsuarioActual,
} from "../services/auth.service.js";

const opcionesCookieBase = {
  httpOnly: true,

  secure:
    process.env.NODE_ENV ===
    "production",

  sameSite:
    process.env.NODE_ENV ===
    "production"
      ? "none"
      : "lax",
};


// ===================================
// LOGIN CON GOOGLE
// ===================================

export const loginGoogle = async (
  req,
  res
) => {
  try {
    const {
      token,
      usuario,
    } = await ingresarConGoogle(
      req.body?.credential
    );

    res.cookie(
      "session",
      token,
      {
        ...opcionesCookieBase,
        // 30 días, igual que el vencimiento del token
        maxAge:
          30 * 24 * 60 * 60 * 1000,
      }
    );

    res.json({
      message:
        "Sesión iniciada correctamente",
      usuario,
    });

  } catch (error) {
    if (!error.status || error.status >= 500) {
      console.error(
        "❌ Error al ingresar con Google:",
        error.message
      );
    }

    res.status(error.status || 500).json({
      error:
        error.status && error.status < 500
          ? error.message
          : "No se pudo ingresar con Google",
    });
  }
};


// ===================================
// LOGOUT
// ===================================

export const logout = (
  req,
  res
) => {
  res.clearCookie(
    "session",
    opcionesCookieBase
  );

  res.json({
    message:
      "Sesión cerrada correctamente",
  });
};


// ===================================
// USUARIO ACTUAL
// ===================================

export const me = async (
  req,
  res
) => {
  try {
    const usuario =
      await obtenerUsuarioActual(
        req.usuario
      );

    if (
      !usuario ||
      !usuario.activo
    ) {
      return res
        .status(401)
        .json({
          error:
            "Usuario inválido",
        });
    }

    res.json(usuario);

  } catch (error) {
    res.status(500).json({
      error:
        "Error al obtener el usuario",
    });
  }
};
