import {
  obtenerOrigenes,
  obtenerOrigenPorId,
  crearOrigen,
  actualizarOrigen,
  desactivarOrigen,
} from "../repositories/origen.repository.js";

export const listarOrigenes = async (
  usuarioId
) => {
  return await obtenerOrigenes(
    usuarioId
  );
};

export const buscarOrigen = async (
  usuarioId,
  id
) => {
  const origen = await obtenerOrigenPorId(
    usuarioId,
    id
  );

  if (!origen) {
    throw new Error("Origen no encontrado");
  }

  return origen;
};

const limpiarNombre = (nombre) => {
  const nombreLimpio =
    typeof nombre === "string" ? nombre.trim() : "";

  if (!nombreLimpio) {
    throw new Error("El nombre es obligatorio");
  }

  if (nombreLimpio.length > 100) {
    throw new Error(
      "El nombre no puede superar los 100 caracteres"
    );
  }

  return nombreLimpio;
};

// undefined = no se mandó (no se cambia); si viene, tiene que ser
// true o false.
const validarEsTarjeta = (esTarjeta) => {
  if (
    esTarjeta !== undefined &&
    typeof esTarjeta !== "boolean"
  ) {
    throw new Error(
      "El tilde de tarjeta tiene que ser sí o no"
    );
  }

  return esTarjeta;
};

export const agregarOrigen = async (
  usuarioId,
  nombre,
  esTarjeta
) => {
  const nombreLimpio = limpiarNombre(nombre);

  return await crearOrigen(
    usuarioId,
    nombreLimpio,
    validarEsTarjeta(esTarjeta)
  );
};

// Se puede mandar solo el nombre, solo el tilde de tarjeta o ambos.
export const editarOrigen = async (
  usuarioId,
  id,
  { nombre, esTarjeta } = {}
) => {
  if (nombre === undefined && esTarjeta === undefined) {
    throw new Error("No hay cambios para guardar");
  }

  const origen = await actualizarOrigen(
    usuarioId,
    id,
    {
      nombre:
        nombre === undefined
          ? undefined
          : limpiarNombre(nombre),
      esTarjeta: validarEsTarjeta(esTarjeta),
    }
  );

  if (!origen) {
    throw new Error("Origen no encontrado");
  }

  return origen;
};

export const eliminarOrigen = async (
  usuarioId,
  id
) => {
  const origen = await desactivarOrigen(
    usuarioId,
    id
  );

  if (!origen) {
    throw new Error("Origen no encontrado");
  }

  return origen;
};