// Pasa sin conexión, o si se publicó una versión nueva con la app
// abierta (los archivos cambian de nombre): recargar lo resuelve.
const PantallaNoDisponible = () => (
  <div className="mensaje error" role="alert">
    <p>No se pudo abrir esta pantalla.</p>

    <button
      type="button"
      className="boton-secundario"
      onClick={() => window.location.reload()}
    >
      Reintentar
    </button>
  </div>
);

export default PantallaNoDisponible;
