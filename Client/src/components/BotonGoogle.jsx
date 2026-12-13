import { useEffect, useRef, useState } from "react";

import { temaActual } from "../utils/tema";

// El ID de cliente de Google es público (viaja en la página); no es el
// secreto. La variable VITE_GOOGLE_CLIENT_ID lo reemplaza si se define.
const CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  "630891781057-87lpudquqnmavo0br3ma6fn13f1orl8b.apps.googleusercontent.com";

const SCRIPT = "https://accounts.google.com/gsi/client";

// Carga una sola vez la librería de Google ("Sign in with Google").
let cargaScript = null;

const cargarGoogle = () => {
  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }

  if (!cargaScript) {
    cargaScript = new Promise((resolve, reject) => {
      const script = document.createElement("script");

      script.src = SCRIPT;
      script.async = true;
      script.onload = resolve;
      script.onerror = () => {
        cargaScript = null;
        reject(new Error("No se pudo cargar Google"));
      };

      document.head.appendChild(script);
    });
  }

  return cargaScript;
};

// Botón oficial de Google. onCredencial recibe el token que hay que
// mandar al servidor.
const BotonGoogle = ({ onCredencial, deshabilitado = false }) => {
  const contenedor = useRef(null);

  // El último callback, sin volver a dibujar el botón
  const callback = useRef(onCredencial);

  const [error, setError] = useState(
    CLIENT_ID ? "" : "Falta configurar VITE_GOOGLE_CLIENT_ID."
  );

  useEffect(() => {
    callback.current = onCredencial;
  }, [onCredencial]);

  useEffect(() => {
    if (!CLIENT_ID) return;

    let activo = true;

    cargarGoogle()
      .then(() => {
        if (!activo || !contenedor.current) return;

        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (respuesta) =>
            callback.current(respuesta.credential),
          ux_mode: "popup",
          context: "signin",
        });

        const oscuro = temaActual() === "oscuro";

        window.google.accounts.id.renderButton(contenedor.current, {
          type: "standard",
          theme: oscuro ? "filled_black" : "outline",
          size: "large",
          text: "continue_with",
          shape: "pill",
          locale: "es-419",
          width: Math.min(contenedor.current.offsetWidth || 320, 400),
        });
      })
      .catch((causa) => {
        if (activo) setError(causa.message);
      });

    return () => {
      activo = false;
    };
  }, []);

  return (
    <div className="boton-google">

      <div
        ref={contenedor}
        className="boton-google-contenedor"
        aria-disabled={deshabilitado}
        style={
          deshabilitado
            ? { pointerEvents: "none", opacity: 0.6 }
            : undefined
        }
      />

      {error && (
        <p className="mensaje error">
          {error}
        </p>
      )}

    </div>
  );
};

export default BotonGoogle;
