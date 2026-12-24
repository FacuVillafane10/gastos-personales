import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";

import {
  buscarUsuarioPorEmail,
  buscarUsuarioPorGoogle,
  buscarUsuarioPorId,
  crearUsuarioGoogle,
  vincularGoogle,
} from "../repositories/usuario.repository.js";
import { aceptarInvitaciones } from "../repositories/familia.repository.js";

const conEstado = (mensaje, status) =>
  Object.assign(new Error(mensaje), { status });

const clienteGoogle = new OAuth2Client();

// ID de cliente de Google de la app (el mismo que usa el frontend). Es
// público, no es el secreto. GOOGLE_CLIENT_ID lo reemplaza si se define.
const GOOGLE_CLIENT_ID =
  process.env.GOOGLE_CLIENT_ID ||
  "630891781057-87lpudquqnmavo0br3ma6fn13f1orl8b.apps.googleusercontent.com";

// Verifica el token que devuelve el botón de Google (firma, emisor,
// vencimiento y que sea para esta app) y devuelve sus datos.
const verificarTokenGoogle = async (credencial) => {
  if (
    typeof credencial !== "string" ||
    !credencial ||
    credencial.length > 5000
  ) {
    throw conEstado("Falta el token de Google", 400);
  }

  let datos;

  try {
    const ticket = await clienteGoogle.verifyIdToken({
      idToken: credencial,
      audience: GOOGLE_CLIENT_ID,
    });

    datos = ticket.getPayload();
  } catch {
    throw conEstado("No se pudo verificar la cuenta de Google", 401);
  }

  if (!datos?.sub || !datos.email) {
    throw conEstado("La cuenta de Google no tiene email", 401);
  }

  // Sin email verificado no se puede saber si la cuenta es de quien
  // dice: no se vincula ni se crea.
  if (datos.email_verified !== true) {
    throw conEstado(
      "El email de tu cuenta de Google no está verificado",
      401
    );
  }

  return {
    googleSub: datos.sub,
    email: datos.email.trim().toLowerCase(),
    nombre: (datos.name || datos.given_name || datos.email)
      .trim()
      .slice(0, 100),
  };
};

// Ingresa con Google:
// 1. Si la cuenta de Google ya está vinculada, entra a esa cuenta.
// 2. Si no, y hay una cuenta con el mismo email, la vincula (así se
//    conservan los datos de quien se registró con email y contraseña).
// 3. Si no hay ninguna, crea una cuenta nueva.
export const ingresarConGoogle = async (credencial) => {
  if (!process.env.JWT_SECRET) {
    throw conEstado("JWT_SECRET no está configurado", 500);
  }

  const { googleSub, email, nombre } =
    await verificarTokenGoogle(credencial);

  let usuario = await buscarUsuarioPorGoogle(googleSub);

  if (!usuario) {
    const existente = await buscarUsuarioPorEmail(email);

    if (existente) {
      // Ya vinculada a otra cuenta de Google con el mismo email (no
      // debería pasar): no se cambia.
      if (existente.google_sub) {
        throw conEstado(
          "Esta cuenta ya está vinculada a otra cuenta de Google",
          403
        );
      }

      usuario =
        (await vincularGoogle(existente.id, googleSub)) ||
        (await buscarUsuarioPorGoogle(googleSub));
    } else {
      try {
        usuario = await crearUsuarioGoogle({
          nombre,
          email,
          googleSub,
        });
      } catch (error) {
        // Dos ingresos a la vez: el otro ya la creó
        if (error.code !== "23505") throw error;

        usuario = await buscarUsuarioPorGoogle(googleSub);
      }
    }
  }

  if (!usuario || usuario.google_sub !== googleSub) {
    throw conEstado("No se pudo ingresar con Google", 401);
  }

  if (!usuario.activo) {
    throw conEstado("La cuenta está desactivada", 403);
  }

  // Si invitaron a este mail a una familia, entra a esa familia.
  await aceptarInvitaciones(usuario.id, email);

  // sv: versión de sesión. Si después se cierra la sesión en todos los
  // dispositivos, este token deja de valer (ver utils/sesion.js).
  const token = jwt.sign(
    { sv: usuario.sesion_version ?? 0 },
    process.env.JWT_SECRET,
    {
      subject: String(usuario.id),
      expiresIn: "30d",
      algorithm: "HS256",
    }
  );

  return {
    token,
    usuario: {
      id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
    },
  };
};

// Quien inició sesión, si es titular de la familia cuyos datos ve y,
// si no lo es, el nombre del titular de esa familia.
export const obtenerUsuarioActual = async (usuario) => {
  const [persona, titular] = await Promise.all([
    buscarUsuarioPorId(usuario.personaId),
    usuario.esTitular ? null : buscarUsuarioPorId(usuario.id),
  ]);

  if (!persona) {
    return null;
  }

  return {
    ...persona,
    esTitular: usuario.esTitular,
    familiaDe: titular?.nombre || null,
  };
};
