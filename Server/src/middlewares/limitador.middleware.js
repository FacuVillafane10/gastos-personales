import { rateLimit } from "express-rate-limit";

const respuesta = (mensaje) => (req, res) =>
  res.status(429).json({ error: mensaje });

// Ingreso con Google: frena la fuerza bruta y el abuso del endpoint.
// Se cuenta por IP (app.set("trust proxy") en app.js).
export const limitarAuth = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: respuesta(
    "Demasiados intentos. Probá de nuevo en unos minutos."
  ),
});

// Invitaciones de familia (envían mails): se cuenta por persona
// que inició sesión, no por IP, porque la ruta es privada.
export const limitarInvitaciones = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) =>
    `persona-${req.usuario?.personaId ?? req.ip}`,
  validate: { keyGeneratorIpFallback: false },
  handler: respuesta(
    "Enviaste muchas invitaciones. Probá de nuevo más tarde."
  ),
});

// Copia de seguridad: lee todas las tablas de la cuenta, así que se
// limita por persona que inició sesión para no cargar la base gratis.
export const limitarCopias = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) =>
    `copia-${req.usuario?.personaId ?? req.ip}`,
  validate: { keyGeneratorIpFallback: false },
  handler: respuesta(
    "Bajaste varias copias seguidas. Probá de nuevo en un rato."
  ),
});
