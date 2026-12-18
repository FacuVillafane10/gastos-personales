import { Router } from "express";

import {
  getCategoriasSugeridas,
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