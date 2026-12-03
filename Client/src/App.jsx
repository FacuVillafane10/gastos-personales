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
import Registro from "./pages/Registro";
import CambiarPassword from "./pages/CambiarPassword";

import RutaProtegida from "./components/RutaProtegida";
import OlvidePassword from "./pages/OlvidePassword";
import RestablecerPassword from "./pages/RestablecerPassword";
import Inicio from "./pages/Inicio";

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

    <Routes>

      {/* PORTADA - RUTA PÚBLICA */}

      <Route
        path="/inicio"
        element={<Inicio />}
      />

      {/* LOGIN - RUTA PÚBLICA */}

      <Route
        path="/login"
        element={<Login />}
      />

      {/* OLVIDÉ CONTRASEÑA - RUTA PÚBLICA */}

      <Route
        path="/olvide-password"
        element={<OlvidePassword />}
      />


      {/* RESTABLECER CONTRASEÑA - RUTA PÚBLICA */}

      <Route
        path="/restablecer-password"
        element={<RestablecerPassword />}
      />
      {/* REGISTRO - RUTA PÚBLICA */}

      <Route
        path="/registro"
        element={<Registro />}
      />


      {/* DASHBOARD - RUTA PRIVADA (sin sesión, va a la portada) */}

      <Route
        path="/"
        element={
          <RutaProtegida redireccion="/inicio">
            <Dashboard />
          </RutaProtegida>
        }
      />


      {/* CAMBIAR CONTRASEÑA - RUTA PRIVADA */}

      <Route
        path="/cambiar-password"
        element={
          <RutaProtegida>
            <CambiarPassword />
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