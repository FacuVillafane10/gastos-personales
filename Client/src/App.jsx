import { useEffect } from "react";

import {
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router";

import { marcarActividad } from "./utils/visita";

import Dashboard from "./pages/Dashboard";
import Movimientos from "./pages/Movimientos";
import Ingresos from "./pages/Ingresos";
import Ahorros from "./pages/Ahorros";
import Administrar from "./pages/Administrar";
import Login from "./pages/Login";

import RutaProtegida from "./components/RutaProtegida";
import AvisoServidor from "./components/AvisoServidor";
import Inicio from "./pages/Inicio";
import Privacidad from "./pages/Privacidad";

// Registra que la app se está usando (ver utils/visita.js): así se
// distingue una visita nueva de la misma visita de siempre.
function MarcarActividad() {
  const ubicacion = useLocation();

  useEffect(() => {
    marcarActividad();
  }, [ubicacion]);

  return null;
}

function App() {
  return (
    <>
    <MarcarActividad />

    <AvisoServidor />

    <Routes>

      {/* PORTADA - RUTA PÚBLICA */}

      <Route
        path="/inicio"
        element={<Inicio />}
      />

      {/* POLÍTICA DE PRIVACIDAD - RUTA PÚBLICA */}

      <Route
        path="/privacidad"
        element={<Privacidad />}
      />

      {/* LOGIN - RUTA PÚBLICA */}

      <Route
        path="/login"
        element={<Login />}
      />

      {/* Se ingresa solo con Google: las pantallas de contraseña y
          registro llevan al login */}

      {[
        "/registro",
        "/olvide-password",
        "/restablecer-password",
      ].map((ruta) => (
        <Route
          key={ruta}
          path={ruta}
          element={<Navigate to="/login" replace />}
        />
      ))}


      {/* DASHBOARD - RUTA PRIVADA (sin sesión, va a la portada) */}

      <Route
        path="/"
        element={
          <RutaProtegida redireccion="/inicio">
            <Dashboard />
          </RutaProtegida>
        }
      />


      {/* MOVIMIENTOS - RUTA PRIVADA */}

      <Route
        path="/origen/:id"
        element={
          <RutaProtegida>
            <Movimientos />
          </RutaProtegida>
        }
      />


      {/* INGRESOS - RUTA PRIVADA */}

      <Route
        path="/ingresos"
        element={
          <RutaProtegida>
            <Ingresos />
          </RutaProtegida>
        }
      />


      {/* AHORROS - RUTA PRIVADA */}

      <Route
        path="/ahorros"
        element={
          <RutaProtegida>
            <Ahorros />
          </RutaProtegida>
        }
      />


      {/* ORÍGENES Y CATEGORÍAS - RUTA PRIVADA */}

      <Route
        path="/administrar"
        element={
          <RutaProtegida>
            <Administrar />
          </RutaProtegida>
        }
      />


      {/* CUALQUIER RUTA DESCONOCIDA */}

      <Route
        path="*"
        element={
          <Navigate
            to="/"
            replace
          />
        }
      />

    </Routes>
    </>
  );
}

export default App;