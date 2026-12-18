import {
  obtenerCategorias,
  obtenerCategoriaPorId,
  crearCategoria,
  actualizarCategoria,
  desactivarCategoria,
  guardarPresupuestoCategoria,
} from "../repositories/categoria.repository.js";

export const listarCategorias = async (
  usuarioId
) => {
  return await obtenerCategorias(
    usuarioId
  );
};

export const buscarCategoria = async (
  usuarioId,
  id
) => {
  const categoria =
    await obtenerCategoriaPorId(
      usuarioId,
      id
    );

  if (!categoria) {
    throw new Error(
      "Categoría no encontrada"
    );
  }

  return categoria;
};

export const agregarCategoria = async (
  usuarioId,
  nombre
) => {
  const nombreLimpio =
    nombre?.trim();

  if (!nombreLimpio) {
    throw new Error(
      "El nombre es obligatorio"
    );
  }

  if (nombreLimpio.length > 100) {
    throw new Error(
      "El nombre no puede superar los 100 caracteres"
    );
  }

  return await crearCategoria(
    usuarioId,
    nombreLimpio
  );
};

export const editarCategoria = async (
  usuarioId,
  id,
  nombre
) => {
  const nombreLimpio =
    nombre?.trim();

  if (!nombreLimpio) {
    throw new Error(
      "El nombre es obligatorio"
    );
  }

  if (nombreLimpio.length > 100) {
    throw new Error(
      "El nombre no puede superar los 100 caracteres"
    );
  }

  const categoria =
    await actualizarCategoria(
      usuarioId,
      id,
      nombreLimpio
    );

  if (!categoria) {
    throw new Error(
      "Categoría no encontrada"
    );
  }

  return categoria;
};

export const eliminarCategoria = async (
  usuarioId,
  id
) => {
  const categoria =
    await desactivarCategoria(
      usuarioId,
      id
    );

  if (!categoria) {
    throw new Error(
      "Categoría no encontrada"
    );
  }

  return categoria;
};

// monto vacío o 0 = quitar el presupuesto
export const fijarPresupuesto = async (
  usuarioId,
  id,
  monto
) => {
  const categoriaId = Number(id);

  if (!Number.isInteger(categoriaId) || categoriaId <= 0) {
    throw new Error("La categoría es inválida");
  }

  let presupuesto = null;

  if (monto !== null && monto !== undefined && monto !== "") {
    presupuesto = Number(monto);

    if (!Number.isFinite(presupuesto) || presupuesto < 0) {
      throw new Error("El presupuesto debe ser un número positivo");
    }

    if (presupuesto >= 1e12) {
      throw new Error("El presupuesto es demasiado grande");
    }

    presupuesto = presupuesto === 0 ? null : presupuesto;
  }

  const categoria = await guardarPresupuestoCategoria(
    usuarioId,
    categoriaId,
    presupuesto
  );

  if (!categoria) {
    throw new Error("Categoría no encontrada");
  }

  return categoria;
};
