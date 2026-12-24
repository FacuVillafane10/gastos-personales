import {
  useEffect,
  useState,
} from "react";

import {
  Navigate,
} from "react-router";

import {
  obtenerUsuarioActual,
} from "../services/api";
import {
  haySesionIniciada,
} from "../utils/sesion";

// Si en este dispositivo ya había una sesión, la pantalla se abre
// enseguida y la verificación corre a la par de sus datos. Si no, se
// espera la respuesta antes de mostrarla.
const RutaProtegida = ({
  children,
  redireccion = "/login",
}) => {
  const [estado, setEstado] =
    useState(() =>
      haySesionIniciada()
        ? "autenticado"
        : "cargando"
    );

  useEffect(() => {
    const verificarSesion =
      async () => {
        try {
          await obtenerUsuarioActual();

          setEstado(
            "autenticado"
          );
        } catch (error) {
          // Con la pantalla ya abierta, un corte de conexión o un error
          // del servidor no significa que la sesión haya vencido.
          setEstado((actual) =>
            actual === "autenticado" &&
            error.status !== 401
              ? actual
              : "no-autenticado"
          );
        }
      };

    verificarSesion();
  }, []);

  if (estado === "cargando") {
    return (
      <p className="mensaje">
        Cargando...
      </p>
    );
  }

  if (
    estado === "no-autenticado"
  ) {
    return (
      <Navigate
        to={redireccion}
        replace
      />
    );
  }

  return children;
};

export default RutaProtegida;
