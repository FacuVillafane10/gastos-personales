import { Router } from "express";

import {
  getPapelera,
  postRestaurarCategoria,
  postRestaurarGasto,
  postRestaurarOrigen,
} from "../controllers/papelera.controller.js";

const router = Router();

router.get("/", getPapelera);

router.post("/gastos/:id/restaurar", postRestaurarGasto);

router.post("/origenes/:id/restaurar", postRestaurarOrigen);

router.post("/categorias/:id/restaurar", postRestaurarCategoria);

export default router;
