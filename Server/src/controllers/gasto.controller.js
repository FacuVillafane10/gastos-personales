import { obtenerCotizacionesReferencia } from "../services/cotizacion.service.js";
import {
  consultarVencimiento,
  listarCategoriasSugeridas,
  generarCuotasSiguientes,
  listarGastosMensuales,
  guardarCambios,
  exportarGastosCsv,
  consultarCotizacionSugerida,
} from "../services/gasto.service.js";

export const getGastos = async (req, res) => {
  try {
    const {
      origenId,
      anio,
      mes,
    } = req.query;

  const gastos = await listarGastosMensuales(
    req.usuario.id,
    origenId,
    anio,
    mes
  );

    res.json(gastos);
  } catch (error) {
    res.status(400).json({
      error: error.message,
    });
  }
};

export const getCategoriasSugeridas = async (req, res) => {
  try {
    res.json(await listarCategoriasSugeridas(req.usuario.id));
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
};

export const getVencimiento = async (req, res) => {
  try {
    const { origenId, anio, mes } = req.query;

    const fecha = await consultarVencimiento(
      req.usuario.id,
      origenId,
      anio,
      mes
    );

    res.json({ fecha });
  } catch (error) {
    res.status(400).json({
      error: error.message,
    });
  }
};

export const postCuotasSiguientes = async (
  req,
  res
) => {
  try {
    const { origenId, anio, mes, ids, cantidad } = req.body;

    const resultado = await generarCuotasSiguientes(
      req.usuario.id,
      origenId,
      anio,
      mes,
      { ids, cantidad }
    );

    res.json(resultado);
  } catch (error) {
    res.status(400).json({
      error: error.message,
    });
  }
};

export const postCambiosGastos = async (
  req,
  res
) => {
  try {
    const {
      origenId,
      crear = [],
      actualizar = [],
      eliminar = [],
      vencimiento = null,
    } = req.body;

    const resultado = await guardarCambios(
      req.usuario.id,
      origenId,
      {
        crear,
        actualizar,
        eliminar,
        vencimiento,
      }
    );

    res.json({
      message: "Cambios guardados correctamente",
      ...resultado,
    });
  } catch (error) {
    res.status(400).json({
      error: error.message,
    });
  }
};

export const getExportarGastos = async (req, res) => {
  try {
    const { anio, mes } = req.query;

    const { csv, nombreArchivo } = await exportarGastosCsv(
      req.usuario.id,
      anio,
      mes
    );

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${nombreArchivo}"`
    );
    res.setHeader("Cache-Control", "no-store");

    res.send(csv);
  } catch (error) {
    res.status(400).json({
      error: error.message,
    });
  }
};


export const getCotizacionSugerida = async (req, res) => {
  try {
    res.json({
      cotizacion: await consultarCotizacionSugerida(req.usuario.id),
    });
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
};


export const getCotizacionesReferencia = async (req, res) => {
  try {
    res.json({
      referencias: await obtenerCotizacionesReferencia(),
    });
  } catch (error) {
    // no es un error de la persona: el servicio externo no respondió
    res.status(502).json({
      error: "No se pudo traer la cotización de referencia",
    });
  }
};
