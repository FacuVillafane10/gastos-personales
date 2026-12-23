import { Router } from "express";

import {
  loginGoogle,
  logout,
  logoutTodos,
  me,
} from "../controllers/auth.controller.js";

import {
  requerirAutenticacion,
} from "../middlewares/auth.middleware.js";

const router = Router();


// ===================================
// RUTAS PÚBLICAS
// ===================================

// Se ingresa solo con Google (también crea la cuenta la primera vez).
router.post(
  "/google",
  loginGoogle
);

router.post(
  "/logout",
  logout
);


// ===================================
// RUTAS PRIVADAS
// ===================================

router.get(
  "/me",
  requerirAutenticacion,
  me
);

// Cierra la sesión en todos los dispositivos de quien lo pide.
router.post(
  "/logout-todos",
  requerirAutenticacion,
  logoutTodos
);


export default router;
