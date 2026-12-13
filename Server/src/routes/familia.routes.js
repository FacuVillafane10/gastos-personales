import { Router } from "express";

import {
  deleteInvitacion,
  deleteMiembro,
  getFamilia,
  postInvitacion,
  postSalir,
  putFamiliaActiva,
} from "../controllers/familia.controller.js";

const router = Router();

router.get("/", getFamilia);

router.post("/invitaciones", postInvitacion);

router.delete("/invitaciones/:id", deleteInvitacion);

router.delete("/miembros/:id", deleteMiembro);

router.post("/salir", postSalir);

router.put("/activa", putFamiliaActiva);

export default router;
