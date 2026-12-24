import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";

//import "./index.css";
import "./styles/global.css";
// Todos los estilos juntos y en este orden: las pantallas se bajan por
// separado y comparten clases, así ninguna depende de cuál se abrió antes.
import "./styles/dashboard.css";
import "./styles/graficos.css";
import "./styles/movimientos.css";
import "./styles/ingresos.css";
import "./styles/ahorros.css";
import "./styles/administrar.css";
import "./styles/auth.css";
import "./styles/inicio.css";
import App from "./App.jsx";
import { registrarServiceWorker } from "./utils/instalar";
import { despertarApi } from "./services/api";

registrarServiceWorker();

// El servidor gratis de Render se duerme: se lo despierta ya, sin
// esperar al primer pedido de verdad.
despertarApi();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);