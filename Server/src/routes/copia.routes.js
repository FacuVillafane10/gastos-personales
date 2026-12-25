import { Router } from "express";

import { getCopiaSeguridad } from "../controllers/copia.controller.js";

import { limitarCopias } from "../middlewares/limitador.middleware.js";

const router = Router();

router.get("/", limitarCopias, getCopiaSeguridad);

export default router;
