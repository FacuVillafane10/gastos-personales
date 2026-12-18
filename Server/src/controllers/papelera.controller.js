import {
  obtenerPapelera,
  restaurarCategoria,
  restaurarGasto,
  restaurarOrigen,
} from "../repositories/papelera.repository.js";

const idValido = (valor) => {
  const id = Number(valor);

  return Number.isInteger(id) && id > 0 ? id : null;
};

const responderError = (res, error) =>
  res.status(error.status || 400).json({
    error: error.message,
  });

export const getPapelera = async (req, res) => {
  try {
    res.json(await obtenerPapelera(req.usuario.id));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const postRestaurarGasto = async (req, res) => {
  try {
    const id = idValido(req.params.id);

    if (!id) throw new Error("El gasto es inválido");

    res.json(await restaurarGasto(req.usuario.id, id));
  } catch (error) {
    responderError(res, error);
  }
};

export const postRestaurarOrigen = async (req, res) => {
  try {
    const id = idValido(req.params.id);

    if (!id) throw new Error("El origen es inválido");

    res.json(await restaurarOrigen(req.usuario.id, id));
  } catch (error) {
    responderError(res, error);
  }
};

export const postRestaurarCategoria = async (req, res) => {
  try {
    const id = idValido(req.params.id);

    if (!id) throw new Error("La categoría es inválida");

    res.json(await restaurarCategoria(req.usuario.id, id));
  } catch (error) {
    responderError(res, error);
  }
};
