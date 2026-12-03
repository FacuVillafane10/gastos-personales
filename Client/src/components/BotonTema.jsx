import { useTema } from "../hooks/useTema";

// Botón para pasar de modo claro a oscuro y viceversa. Muestra el ícono
// del modo al que se va a pasar (luna en claro, sol en oscuro).
const BotonTema = ({ className = "" }) => {
  const [tema, alternar] = useTema();

  const aOscuro = tema === "claro";

  const texto = aOscuro
    ? "Cambiar a modo oscuro"
    : "Cambiar a modo claro";

  return (
    <button
      type="button"
      className={`boton-tema ${className}`}
      onClick={alternar}
      aria-label={texto}
      title={texto}
    >
      {aOscuro ? (
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      )}
    </button>
  );
};

export default BotonTema;
