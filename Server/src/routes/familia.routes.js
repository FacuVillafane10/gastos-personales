import { Router } from "express";

import {
  deleteInvitacion,
  deleteMiembro,
  getFamilia,
  postInvitacion,
  postSalir,
} from "../controllers/familia.controller.js";

const router = Router();

router.get("/", getFamilia);

router.post("/invitaciones", postInvitacion);

router.delete("/invitaciones/:id", deleteInvitacion);

router.delete("/miembros/:id", deleteMiembro);

router.post("/salir", postSalir);

export default router;
