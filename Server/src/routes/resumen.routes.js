import { Router } from "express";

import {
  getEvolucionMensual,
  getResumenMensual,
  getSuscripciones,
} from "../controllers/resumen.controller.js";

const router = Router();

router.get("/", getResumenMensual);

router.get("/evolucion", getEvolucionMensual);

router.get("/suscripciones", getSuscripciones);

export default router;