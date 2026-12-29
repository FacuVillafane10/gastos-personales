import { Router } from "express";

import {
  getAhorros,
  postCambiosAhorros,
} from "../controllers/ahorro.controller.js";

import {
  deleteMeta,
  postMeta,
  putMeta,
} from "../controllers/metaAhorro.controller.js";

const router = Router();

router.get("/", getAhorros);

router.post("/cambios", postCambiosAhorros);

// Metas de ahorro (el avance viene con GET /)
router.post("/metas", postMeta);

router.put("/metas/:id", putMeta);

router.delete("/metas/:id", deleteMeta);

export default router;
