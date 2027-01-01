import { generarCopiaSeguridad } from "../services/copia.service.js";

export const getCopiaSeguridad = async (req, res) => {
  try {
    const copia = await generarCopiaSeguridad(req.usuario.id);

    // Son todos los datos de la cuenta: que no quede guardada en
    // ningún caché intermedio ni del navegador.
    res.set("Cache-Control", "no-store");

    res.json(copia);
  } catch (error) {
    if (error.status === 404) {
      return res.status(404).json({ error: error.message });
    }

    console.error(
      "❌ No se pudo generar la copia de seguridad:",
      error.message
    );

    res.status(500).json({
      error: "No se pudo generar la copia de seguridad",
    });
  }
};
