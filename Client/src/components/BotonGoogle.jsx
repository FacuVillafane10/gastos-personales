import { useEffect, useRef, useState } from "react";

import { useTema } from "../hooks/useTema";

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

// Botón oficial de Google, a lo ancho de su contenedor y con el tema
// claro u oscuro de la app. onCredencial recibe el token que hay que
// mandar al servidor.
const BotonGoogle = ({ onCredencial, deshabilitado = false }) => {
  const contenedor = useRef(null);

  // El último callback, sin volver a dibujar el botón
  const callback = useRef(onCredencial);

  const [tema] = useTema();

  const [listo, setListo] = useState(false);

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
        if (!activo) return;

        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (respuesta) =>
            callback.current(respuesta.credential),
          ux_mode: "popup",
          context: "signin",
        });

        setListo(true);
      })
      .catch((causa) => {
        if (activo) setError(causa.message);
      });

    return () => {
      activo = false;
    };
  }, []);

  // Se vuelve a dibujar si cambia el tema
  useEffect(() => {
    const nodo = contenedor.current;

    if (!listo || !nodo) return;

    nodo.replaceChildren();

    window.google.accounts.id.renderButton(nodo, {
      type: "standard",
      theme: tema === "oscuro" ? "filled_black" : "outline",
      size: "large",
      text: "continue_with",
      shape: "pill",
      logo_alignment: "left",
      locale: "es-419",
      // Google acepta hasta 400 px
      width: Math.min(nodo.offsetWidth || 320, 400),
    });
  }, [listo, tema]);

  return (
    <div className="boton-google">

      <div
        ref={contenedor}
        className={
          deshabilitado
            ? "boton-google-contenedor deshabilitado"
            : "boton-google-contenedor"
        }
        aria-disabled={deshabilitado}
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
