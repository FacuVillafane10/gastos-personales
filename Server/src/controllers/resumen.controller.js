import {
  generarEvolucionMensual,
  generarResumenMensual,
  generarSuscripciones,
} from "../services/resumen.service.js";

export const getResumenMensual = async (req, res) => {
  try {
    const { anio, mes } = req.query;

    const resumen = await generarResumenMensual(
      req.usuario.id,
      anio,
      mes
    );

    res.json(resumen);
  } catch (error) {
    res.status(400).json({
      error: error.message,
    });
  }
};

export const getEvolucionMensual = async (req, res) => {
  try {
    const { anio, mes } = req.query;

    const evolucion = await generarEvolucionMensual(
      req.usuario.id,
      anio,
      mes
    );

    res.json(evolucion);
  } catch (error) {
    res.status(400).json({
      error: error.message,
    });
  }
};

export const getSuscripciones = async (req, res) => {
  try {
    const { anio, mes } = req.query;

    const suscripciones = await generarSuscripciones(
      req.usuario.id,
      anio,
      mes
    );

    res.json(suscripciones);
  } catch (error) {
    res.status(400).json({
      error: error.message,
    });
  }
};
