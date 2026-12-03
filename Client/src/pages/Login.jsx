import { useState } from "react";
import CampoPassword from "../components/CampoPassword";
import BotonTema from "../components/BotonTema";
import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router";
import "../styles/auth.css";
import {
  iniciarSesion,
} from "../services/api";

const Login = () => {
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();

  const sesionExpirada =
    searchParams.get("expirada") === "1";

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [error, setError] =
    useState("");

  const [cargando, setCargando] =
    useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setCargando(true);
      setError("");

      await iniciarSesion(
        email,
        password
      );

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
  };

  return (
    <main className="login-page">

      <section className="login-card">

        <BotonTema className="boton-tema-tarjeta" />

        <div className="login-header">

          <p className="marca-app">
            Control de Gastos
          </p>

          <h1>Iniciar sesión</h1>

          <p>
            Ingresá para acceder a tus gastos.
          </p>

        </div>

        {sesionExpirada && (
          <p className="aviso-sesion">
            Tu sesión venció, ingresá de nuevo.
          </p>
        )}

        <form
          onSubmit={handleSubmit}
          className="login-form"
        >

          <div>

            <label
              htmlFor="email"
              className="campo-label"
            >
              Email
            </label>

            <input
              id="email"
              type="email"
              className="campo-input"
              value={email}
              autoComplete="email"
              onChange={(event) =>
                setEmail(
                  event.target.value
                )
              }
              required
            />

          </div>

          <div>

            <label
              htmlFor="password"
              className="campo-label"
            >
              Contraseña
            </label>

            <CampoPassword
              id="password"
              value={password}
              autoComplete="current-password"
              onChange={(event) =>
                setPassword(
                  event.target.value
                )
              }
              required
            />

          </div>

          {error && (
            <p className="mensaje error">
              {error}
            </p>
          )}

          <div className="login-recuperar">
            <Link to="/olvide-password">
              ¿Olvidaste tu contraseña?
            </Link>
          </div>

          <button
            type="submit"
            className="boton-guardar login-boton"
            disabled={cargando}
          >
            {cargando
              ? "Ingresando..."
              : "Ingresar"}
          </button>

          <p className="login-registro">
            ¿No tenés cuenta?{" "}
            <Link to="/registro">
              Crear una cuenta
            </Link>
          </p>

          <Link
            to="/inicio"
            className="volver-inicio"
          >
            ¿Qué es Control de Gastos?
          </Link>

        </form>

      </section>

    </main>
  );
};

export default Login;