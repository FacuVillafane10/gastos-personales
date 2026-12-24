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
import {
  limitarAuth,
} from "../middlewares/limitador.middleware.js";

const router = Router();


// ===================================
// RUTAS PÚBLICAS
// ===================================

// Se ingresa solo con Google (también crea la cuenta la primera vez).
// El límite de intentos va acá y no en todo /auth: "/me" se pide al usar
// la app y agotarlo sacaba a la persona de su sesión.
router.post(
  "/google",
  limitarAuth,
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
  limitarAuth,
  requerirAutenticacion,
  logoutTodos
);


export default router;
