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

        <p className="marca-app login-logo">
          Control de Gastos
        </p>

        <div className="login-header">

          <h1>Entrá a tus gastos</h1>

          <p>
            Tarjetas, cuotas y ahorros del mes en un solo lugar,
            compartidos con tu familia.
          </p>

        </div>

        {sesionExpirada && (
          <p className="aviso-sesion">
            Tu sesión venció, ingresá de nuevo.
          </p>
        )}

        <div className="login-acceso">

          <BotonGoogle
            onCredencial={alIngresar}
            deshabilitado={cargando}
          />

          {cargando && (
            <p className="login-nota">
              Ingresando...
            </p>
          )}

          {error && (
            <p className="mensaje error">
              {error}
            </p>
          )}

          <p className="login-nota">
            ¿Te invitaron a una familia? Entrá con la cuenta de
            Google del mail invitado.
          </p>

        </div>

        <nav
          className="login-pie"
          aria-label="Más información"
        >

          <Link to="/inicio">
            Qué es Control de Gastos
          </Link>

          <span aria-hidden="true">·</span>

          <Link to="/privacidad">
            Privacidad
          </Link>

        </nav>

      </section>

    </main>
  );
};

export default Login;
