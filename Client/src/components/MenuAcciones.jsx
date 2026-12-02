import { useEffect, useId, useRef, useState } from "react";

import { Link } from "react-router";

// Botón que abre una lista de acciones. Se cierra al tocar afuera,
// con Escape o al elegir una opción.
// opciones: [{ texto, onClick | to, peligro?, disabled? }]
const MenuAcciones = ({
  etiqueta,
  ariaLabel,
  opciones,
  className = "boton-secundario",
  alinear = "derecha",
}) => {
  const [abierto, setAbierto] = useState(false);

  const contenedor = useRef(null);

  const idMenu = useId();

  useEffect(() => {
    if (!abierto) return;

    const alTocarAfuera = (event) => {
      if (!contenedor.current?.contains(event.target)) {
        setAbierto(false);
      }
    };

    const alApretarTecla = (event) => {
      if (event.key === "Escape") {
        setAbierto(false);
      }
    };

    document.addEventListener("pointerdown", alTocarAfuera);
    document.addEventListener("keydown", alApretarTecla);

    return () => {
      document.removeEventListener("pointerdown", alTocarAfuera);
      document.removeEventListener("keydown", alApretarTecla);
    };
  }, [abierto]);

  const visibles = opciones.filter(Boolean);

  return (
    <div className="menu-acciones" ref={contenedor}>

      <button
        type="button"
        className={className}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-controls={abierto ? idMenu : undefined}
        aria-label={ariaLabel}
        onClick={() => setAbierto((valor) => !valor)}
      >
        {etiqueta}
      </button>

      {abierto && (
        <ul
          id={idMenu}
          className={`menu-acciones-lista ${alinear}`}
          role="menu"
        >
          {visibles.map((opcion) => {
            const clase = opcion.peligro
              ? "menu-acciones-item peligro"
              : "menu-acciones-item";

            return (
              <li key={opcion.texto} role="none">
                {opcion.to ? (
                  <Link
                    to={opcion.to}
                    role="menuitem"
                    className={clase}
                    onClick={() => setAbierto(false)}
                  >
                    {opcion.texto}
                  </Link>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    className={clase}
                    disabled={opcion.disabled}
                    onClick={() => {
                      setAbierto(false);
                      opcion.onClick();
                    }}
                  >
                    {opcion.texto}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

    </div>
  );
};

// Tres puntos dibujados (el carácter "⋯" no está en todas las fuentes)
export const IconoPuntos = () => (
  <svg
    width="16"
    height="4"
    viewBox="0 0 16 4"
    aria-hidden="true"
    fill="currentColor"
  >
    <circle cx="2" cy="2" r="1.8" />
    <circle cx="8" cy="2" r="1.8" />
    <circle cx="14" cy="2" r="1.8" />
  </svg>
);

export default MenuAcciones;
