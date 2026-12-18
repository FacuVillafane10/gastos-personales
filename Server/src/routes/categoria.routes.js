import { Router } from "express";

import {
  getCategorias,
  getCategoria,
  postCategoria,
  putCategoria,
  deleteCategoria,
  putPresupuesto,
} from "../controllers/categoria.controller.js";

const router = Router();

router.get("/", getCategorias);
router.get("/:id", getCategoria);
router.post("/", postCategoria);
router.put("/:id", putCategoria);
router.put("/:id/presupuesto", putPresupuesto);
router.delete("/:id", deleteCategoria);

export default router;