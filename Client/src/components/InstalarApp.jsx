import { useState } from "react";

import { useInstalarApp } from "../hooks/useInstalarApp";
import {
  cerrarTarjeta,
  instalar,
  pasosIOS,
} from "../utils/instalar";

// Pasos para iPhone/iPad, donde no se puede instalar desde la página.
const PasosIOS = ({ onCerrar }) => (
  <div
    className="modal-overlay"
    onClick={(event) => {
      if (event.target === event.currentTarget) onCerrar();
    }}
  >

    <div
      className="modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="instalar-pasos-titulo"
    >

      <div className="modal-header">

        <div>

          <span className="modal-label">
            Instalar la app
          </span>

          <h2 id="instalar-pasos-titulo">
            En el iPhone o iPad
          </h2>

        </div>

        <button
          type="button"
          className="modal-cerrar"
          onClick={onCerrar}
          aria-label="Cerrar"
        >
          ×
        </button>

      </div>

      <ol className="instalar-pasos">
        <li>
          Tocá <strong>Compartir</strong> (abajo en Safari;
          arriba, en la barra de direcciones, en Chrome).
        </li>
        <li>
          Elegí <strong>Agregar a inicio</strong>. Si no
          aparece, bajá o tocá <strong>Ver más</strong>.
        </li>
        <li>
          Tocá <strong>Agregar</strong>. Control de Gastos queda
          en tu pantalla de inicio.
        </li>
      </ol>

      <div className="modal-acciones">
        <button
          type="button"
          className="boton-guardar"
          onClick={onCerrar}
        >
          Listo
        </button>
      </div>

    </div>

  </div>
);

const useBotonInstalar = () => {
  const [verPasos, setVerPasos] = useState(false);

  const alTocar = async () => {
    const resultado = await instalar();

    if (resultado === "pasos") setVerPasos(true);
  };

  const pasos = verPasos ? (
    <PasosIOS onCerrar={() => setVerPasos(false)} />
  ) : null;

  return { alTocar, pasos };
};

// Tarjeta de invitación (Mis gastos): desde la segunda visita, solo
// en pantallas táctiles y hasta que se toque "Ahora no".
export const TarjetaInstalar = () => {
  const { mostrarTarjeta } = useInstalarApp();

  const { alTocar, pasos } = useBotonInstalar();

  if (!mostrarTarjeta) return pasos;

  return (
    <>
      <section
        className="instalar-tarjeta"
        aria-labelledby="instalar-titulo"
      >

        <div className="instalar-cuerpo">

          <h2 id="instalar-titulo">
            Tené tus gastos en el celular
          </h2>

          <p>
            Instalá la app: abre directo desde la pantalla de
            inicio, como cualquier otra.
          </p>

          <div className="instalar-acciones">

            <button
              type="button"
              className="boton-guardar"
              onClick={alTocar}
            >
              {pasosIOS ? "Cómo instalarla" : "Instalar"}
            </button>

            <button
              type="button"
              className="boton-secundario"
              onClick={cerrarTarjeta}
            >
              Ahora no
            </button>

          </div>

        </div>

      </section>

      {pasos}
    </>
  );
};

// Link "Instalar la app" del pie de página (para quien cambie de idea).
export const BotonInstalar = () => {
  const { sePuede } = useInstalarApp();

  const { alTocar, pasos } = useBotonInstalar();

  return (
    <>
      {sePuede && (
        <button
          type="button"
          className="pie-instalar"
          onClick={alTocar}
        >
          Instalar la app
        </button>
      )}

      {pasos}
    </>
  );
};
