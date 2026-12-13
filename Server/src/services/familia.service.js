import {
  borrarInvitacion,
  crearInvitacion,
  esMiembroDe,
  obtenerFamilia,
  quitarMiembro,
} from "../repositories/familia.repository.js";

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const conEstado = (mensaje, status) =>
  Object.assign(new Error(mensaje), { status });

const soloTitular = (usuario) => {
  if (!usuario.esTitular) {
    throw conEstado(
      "Solo quien creó la familia puede hacer esto",
      403
    );
  }
};

const validarId = (id) => {
  const numero = Number(id);

  if (!Number.isInteger(numero) || numero <= 0) {
    throw conEstado("El ID es inválido", 400);
  }

  return numero;
};

export const verFamilia = async (usuario) => {
  const familia = await obtenerFamilia(usuario.id);

  return {
    esTitular: usuario.esTitular,
    yo: usuario.personaId,
    miembros: familia.miembros,
    // Los mails invitados solo los ve el titular
    invitaciones: usuario.esTitular ? familia.invitaciones : [],
  };
};

export const invitar = async (usuario, email) => {
  soloTitular(usuario);

  const normalizado =
    typeof email === "string"
      ? email.trim().toLowerCase()
      : "";

  if (
    !EMAIL_VALIDO.test(normalizado) ||
    normalizado.length > 255
  ) {
    throw conEstado("El email no tiene un formato válido", 400);
  }

  if (await esMiembroDe(usuario.id, normalizado)) {
    throw conEstado("Esa persona ya está en tu familia", 400);
  }

  const invitacion = await crearInvitacion(usuario.id, normalizado);

  if (!invitacion) {
    throw conEstado("Ese email ya está invitado", 400);
  }

  return invitacion;
};

export const cancelarInvitacion = async (usuario, id) => {
  soloTitular(usuario);

  if (!(await borrarInvitacion(usuario.id, validarId(id)))) {
    throw conEstado("Invitación no encontrada", 404);
  }
};

export const sacarMiembro = async (usuario, id) => {
  soloTitular(usuario);

  if (!(await quitarMiembro(usuario.id, validarId(id)))) {
    throw conEstado("Esa persona no está en tu familia", 404);
  }
};

// Un miembro deja la familia: vuelve a sus propios datos.
export const salirDeFamilia = async (usuario) => {
  if (usuario.esTitular) {
    throw conEstado(
      "Quien creó la familia no puede salir de ella",
      400
    );
  }

  await quitarMiembro(usuario.id, usuario.personaId);
};
