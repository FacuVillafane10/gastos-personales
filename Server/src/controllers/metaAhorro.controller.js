import {
  actualizar,
  crear,
  eliminar,
} from "../services/metaAhorro.service.js";

const responderError = (res, error) => {
  if (!error.estado) {
    console.error("Error en metas de ahorro:", error);
  }

  res.status(error.estado || 500).json({
    error: error.estado
      ? error.message
      : "No se pudo guardar la meta",
  });
};

export const postMeta = async (req, res) => {
  try {
    res.status(201).json(await crear(req.usuario.id, req.body));
  } catch (error) {
    responderError(res, error);
  }
};

export const putMeta = async (req, res) => {
  try {
    res.json(
      await actualizar(req.usuario.id, req.params.id, req.body)
    );
  } catch (error) {
    responderError(res, error);
  }
};

export const deleteMeta = async (req, res) => {
  try {
    await eliminar(req.usuario.id, req.params.id);

    res.json({ message: "Meta eliminada" });
  } catch (error) {
    responderError(res, error);
  }
};
