import { Router } from "express";

import {
  getEvolucionMensual,
  getResumenMensual,
} from "../controllers/resumen.controller.js";

const router = Router();

router.get("/", getResumenMensual);

router.get("/evolucion", getEvolucionMensual);

export default router;