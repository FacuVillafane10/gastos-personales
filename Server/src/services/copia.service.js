import {
  leerDatosDeCuenta,
  nombresDePersonas,
} from "../repositories/copia.repository.js";

import {
  armarCopia,
  idsDePersonas,
} from "../utils/copiaSeguridad.js";

// Copia completa de la cuenta que la persona está usando (req.usuario.id:
// la suya o la de la familia elegida), la misma que ve en la app.
export const generarCopiaSeguridad = async (usuarioId) => {
  const { cuenta, datos } = await leerDatosDeCuenta(usuarioId);

  if (!cuenta) {
    const error = new Error("No se encontró la cuenta");
    error.status = 404;
    throw error;
  }

  const personas = await nombresDePersonas(idsDePersonas(datos));

  return armarCopia({ cuenta, personas, datos });
};
