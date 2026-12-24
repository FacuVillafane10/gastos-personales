import {
  Suspense,
  useEffect,
  useLayoutEffect,
} from "react";

import {
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router";

import { marcarActividad } from "./utils/visita";

import {
  pantallaDiferida,
  precargarEnReposo,
} from "./utils/pantallas";

import Dashboard from "./pages/Dashboard";

import RutaProtegida from "./components/RutaProtegida";
import AvisoServidor from "./components/AvisoServidor";

// Mis gastos viene en la carga inicial porque es lo que se abre casi
// siempre; el resto se baja aparte.
const Movimientos = pantallaDiferida(() =>
  import("./pages/Movimientos")
);
const Ingresos = pantallaDiferida(() =>
  import("./pages/Ingresos")
);
const Ahorros = pantallaDiferida(() =>
  import("./pages/Ahorros")
);
const Administrar = pantallaDiferida(() =>
  import("./pages/Administrar")
);
const Login = pantallaDiferida(() => import("./pages/Login"));
const Inicio = pantallaDiferida(() => import("./pages/Inicio"));
const Privacidad = pantallaDiferida(() =>
  import("./pages/Privacidad")
);

// Con la app en uso se bajan en segundo plano, así entrar a cada
// sección no espera ninguna descarga.
const PANTALLAS_PRIVADAS = [
  Movimientos,
  Ingresos,
  Ahorros,
  Administrar,
];

function PrecargarPantallas() {
  useEffect(
    () => precargarEnReposo(PANTALLAS_PRIVADAS),
    []
  );

  return null;
}

// Cada pantalla se abre desde arriba. Hace falta porque ahora aparecen
// con contenido de entrada y conservarían la altura de la anterior.
function SubirAlCambiar() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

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

    <SubirAlCambiar />

    <AvisoServidor />

    <Suspense
      fallback={<p className="mensaje">Cargando...</p>}
    >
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
            <PrecargarPantallas />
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
    </Suspense>
    </>
  );
}

export default App;