import {
  actualizarMeta,
  crearMeta,
  eliminarMeta,
} from "../repositories/metaAhorro.repository.js";

import { MAX_METAS, normalizarMeta } from "../utils/metas.js";

// Error con código HTTP (el controlador responde con ese código).
const errorConEstado = (mensaje, estado) =>
  Object.assign(new Error(mensaje), { estado });

// Los errores de validación son del pedido (400), no del servidor.
const normalizar = (datos) => {
  try {
    return normalizarMeta(datos);
  } catch (error) {
    throw errorConEstado(error.message, 400);
  }
};

const validarId = (id) => {
  const numero = Number(id);

  if (!Number.isInteger(numero) || numero <= 0) {
    throw errorConEstado("La meta es inválida", 400);
  }

  return numero;
};

export const crear = async (usuarioId, datos) => {
  const id = await crearMeta(usuarioId, normalizar(datos));

  if (id === null) {
    throw errorConEstado(
      `Podés tener hasta ${MAX_METAS} metas. Borrá alguna para sumar otra.`,
      400
    );
  }

  return { id };
};

export const actualizar = async (usuarioId, id, datos) => {
  const metaId = validarId(id);

  const resultado = await actualizarMeta(
    usuarioId,
    metaId,
    normalizar(datos)
  );

  if (resultado === "no_existe") {
    throw errorConEstado("No se encontró la meta", 404);
  }

  if (resultado === "moneda_con_movimientos") {
    throw errorConEstado(
      "La meta ya tiene movimientos asignados: para cambiarle la moneda, primero sacáselos",
      400
    );
  }

  return { id: metaId };
};

export const eliminar = async (usuarioId, id) => {
  const borrada = await eliminarMeta(usuarioId, validarId(id));

  if (!borrada) {
    throw errorConEstado("No se encontró la meta", 404);
  }
};
