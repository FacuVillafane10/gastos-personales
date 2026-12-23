import jwt from "jsonwebtoken";

import { cuentaDeUsuario } from "../repositories/familia.repository.js";
import { sesionVigente } from "../utils/sesion.js";

// req.usuario.id es la cuenta cuyos datos se usan: la del titular de
// la familia (para el titular, su propio id). Todas las consultas de
// datos filtran por ese id, así cada familia ve solo lo suyo.
// req.usuario.personaId es quien inició sesión.
export const requerirAutenticacion = async (
  req,
  res,
  next
) => {
  const token = req.cookies?.session;

  if (!token) {
    return res.status(401).json({
      error: "No autenticado",
    });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(500).json({
      error: "JWT_SECRET no está configurado",
    });
  }

  let personaId;
  let payload;

  try {
    payload = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        algorithms: ["HS256"],
      }
    );

    personaId = Number(payload.sub);
  } catch {
    return res.status(401).json({
      error: "Sesión inválida o vencida",
    });
  }

  if (
    !Number.isInteger(personaId) ||
    personaId <= 0
  ) {
    return res.status(401).json({
      error: "Sesión inválida",
    });
  }

  let cuenta;

  try {
    cuenta = await cuentaDeUsuario(personaId);
  } catch (error) {
    console.error(
      "❌ No se pudo leer la familia:",
      error.message
    );

    return res.status(500).json({
      error: "No se pudo verificar la sesión",
    });
  }

  if (!cuenta) {
    return res.status(401).json({
      error: "Sesión inválida",
    });
  }

  // Se cerró la sesión en todos los dispositivos después de emitir
  // este token.
  if (!sesionVigente(payload, cuenta.sesionVersion)) {
    return res.status(401).json({
      error: "Sesión cerrada",
    });
  }

  req.usuario = {
    id: cuenta.cuentaId,
    personaId,
    esTitular: cuenta.cuentaId === personaId,
  };

  next();
};
