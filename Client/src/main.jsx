import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";

//import "./index.css";
import "./styles/global.css";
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