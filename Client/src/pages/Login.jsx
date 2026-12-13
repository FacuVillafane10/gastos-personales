import { useCallback, useState } from "react";
import BotonTema from "../components/BotonTema";
import BotonGoogle from "../components/BotonGoogle";
import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router";
import "../styles/auth.css";
import {
  ingresarConGoogle,
} from "../services/api";

// Se ingresa solo con Google. La primera vez se crea la cuenta; si te
// invitaron a una familia, entrás directo a sus gastos.
const Login = () => {
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();

  const sesionExpirada =
    searchParams.get("expirada") === "1";

  const [error, setError] =
    useState("");

  const [cargando, setCargando] =
    useState(false);

  const alIngresar = useCallback(
    async (credencial) => {
      try {
        setCargando(true);
        setError("");

        await ingresarConGoogle(credencial);

        navigate("/", {
          replace: true,
        });
      } catch (error) {
        setError(
          error.message ||
            "No se pudo iniciar sesión"
        );
      } finally {
        setCargando(false);
      }
    },
    [navigate]
  );

  return (
    <main className="login-page">

      <section className="login-card">

        <BotonTema className="boton-tema-tarjeta" />

        <div className="login-header">

          <p className="marca-app">
            Control de Gastos
          </p>

          <h1>Ingresar</h1>

          <p>
            Entrá con tu cuenta de Google. Si te invitaron a una
            familia, usá la cuenta de Google del mail invitado.
          </p>

        </div>

        {sesionExpirada && (
          <p className="aviso-sesion">
            Tu sesión venció, ingresá de nuevo.
          </p>
        )}

        <div className="login-form">

          <BotonGoogle
            onCredencial={alIngresar}
            deshabilitado={cargando}
          />

          {cargando && (
            <p className="mensaje">
              Ingresando...
            </p>
          )}

          {error && (
            <p className="mensaje error">
              {error}
            </p>
          )}

          <Link
            to="/inicio"
            className="volver-inicio"
          >
            ¿Qué es Control de Gastos?
          </Link>

          <Link
            to="/privacidad"
            className="volver-inicio"
          >
            Política de privacidad
          </Link>

        </div>

      </section>

    </main>
  );
};

export default Login;
