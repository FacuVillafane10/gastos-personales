import { Router } from "express";

import {
  getCategoriasSugeridas,
  getCotizacionesReferencia,
  getCotizacionSugerida,
  getExportarGastos,
  getGastos,
  getVencimiento,
  postCambiosGastos,
  postCuotasSiguientes,
} from "../controllers/gasto.controller.js";

const router = Router();

router.get("/", getGastos);

router.get("/exportar", getExportarGastos);

router.get("/cotizacion", getCotizacionSugerida);

router.get("/cotizacion/referencia", getCotizacionesReferencia);

router.get("/vencimiento", getVencimiento);

router.get(
  "/categorias-sugeridas",
  getCategoriasSugeridas
);

router.post(
  "/cambios",
  postCambiosGastos
);

router.post(
  "/cuotas-siguientes",
  postCuotasSiguientes
);

export default router;