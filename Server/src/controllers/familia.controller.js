import {
  cambiarFamilia,
  cancelarInvitacion,
  invitar,
  sacarMiembro,
  salirDeFamilia,
  verFamilia,
} from "../services/familia.service.js";

const responderError = (res, error) => {
  if (!error.status || error.status >= 500) {
    console.error("❌ Error en familia:", error.message);
  }

  res.status(error.status || 500).json({
    error:
      error.status && error.status < 500
        ? error.message
        : "No se pudo completar la operación",
  });
};

export const getFamilia = async (req, res) => {
  try {
    res.json(await verFamilia(req.usuario));
  } catch (error) {
    responderError(res, error);
  }
};

export const postInvitacion = async (req, res) => {
  try {
    res
      .status(201)
      .json(await invitar(req.usuario, req.body?.email));
  } catch (error) {
    responderError(res, error);
  }
};

export const deleteInvitacion = async (req, res) => {
  try {
    await cancelarInvitacion(req.usuario, req.params.id);

    res.status(204).end();
  } catch (error) {
    responderError(res, error);
  }
};

export const deleteMiembro = async (req, res) => {
  try {
    await sacarMiembro(req.usuario, req.params.id);

    res.status(204).end();
  } catch (error) {
    responderError(res, error);
  }
};

export const postSalir = async (req, res) => {
  try {
    await salirDeFamilia(req.usuario);

    res.status(204).end();
  } catch (error) {
    responderError(res, error);
  }
};

export const putFamiliaActiva = async (req, res) => {
  try {
    await cambiarFamilia(req.usuario, req.body?.cuentaId);

    res.status(204).end();
  } catch (error) {
    responderError(res, error);
  }
};
