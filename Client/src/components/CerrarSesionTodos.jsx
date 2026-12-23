import { useEffect, useState } from "react";

import { cerrarSesionEnTodos } from "../services/api";

// Confirma "Cerrar sesión en todos los dispositivos". Al confirmar,
// el servidor invalida todas las sesiones de quien lo pide (incluida
// la de este dispositivo) y se vuelve al login.
const CerrarSesionTodos = ({ onCerrado, onCancelar }) => {
  const [cerrando, setCerrando] = useState(false);

  const [error, setError] = useState("");

  useEffect(() => {
    const alApretarTecla = (event) => {
      if (event.key === "Escape" && !cerrando) {
        onCancelar();
      }
    };

    document.addEventListener("keydown", alApretarTecla);

    return () =>
      document.removeEventListener("keydown", alApretarTecla);
  }, [cerrando, onCancelar]);

  const confirmar = async () => {
    setCerrando(true);
    setError("");

    try {
      await cerrarSesionEnTodos();

      onCerrado();
    } catch (err) {
      // 401: la sesión ya no valía (por ejemplo, se cerró desde otro
      // dispositivo). Igual hay que volver a ingresar.
      if (err.status === 401) {
        onCerrado();
        return;
      }

      setError(
        err.message ||
          "No se pudo cerrar la sesión en todos los dispositivos"
      );
      setCerrando(false);
    }
  };

  return (
    <div className="modal-overlay">

      <div
        className="modal"
        role="alertdialog"
        aria-labelledby="tituloCerrarSesionTodos"
        aria-describedby="ayudaCerrarSesionTodos"
      >

        <div className="modal-header">

          <div>

            <span className="modal-label">
              Seguridad
            </span>

            <h2 id="tituloCerrarSesionTodos">
              ¿Cerrar sesión en todos los dispositivos?
            </h2>

          </div>

        </div>

        <p
          id="ayudaCerrarSesionTodos"
          className="modal-ayuda"
        >
          Se cierra tu sesión en todos los celulares y
          computadoras donde ingresaste, también en este.
          Vas a tener que volver a ingresar con Google.
          Los demás miembros de tu familia siguen con su
          sesión abierta.
        </p>

        {error && (
          <p className="modal-error" role="alert">
            {error}
          </p>
        )}

        <div className="modal-acciones confirmar-salida-acciones">

          <button
            type="button"
            className="boton-cancelar"
            onClick={onCancelar}
            disabled={cerrando}
          >
            Cancelar
          </button>

          <button
            type="button"
            className="boton-guardar boton-peligro"
            onClick={confirmar}
            disabled={cerrando}
          >
            {cerrando
              ? "Cerrando..."
              : "Cerrar en todos"}
          </button>

        </div>

      </div>

    </div>
  );
};

export default CerrarSesionTodos;
