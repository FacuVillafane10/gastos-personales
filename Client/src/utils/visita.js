// Distingue una visita nueva (abrir la app desde el ícono de la pantalla
// de inicio, una pestaña restaurada o el historial) de la misma visita de
// siempre (recargar, ir a una tarjeta y volver).
// Se usa para que Mis gastos arranque en el mes actual al abrir la app,
// aunque la dirección guardada (por ejemplo, el ícono del iPhone) tenga
// otro mes.

const CLAVE_EN_CURSO = "visita-en-curso";
const CLAVE_ULTIMA = "ultima-actividad";

// Después de este tiempo sin usar la app, se toma como visita nueva
// aunque la pestaña haya quedado abierta.
const LIMITE_MS = 6 * 60 * 60 * 1000;

export const esVisitaNueva = () => {
  try {
    const enCurso =
      sessionStorage.getItem(CLAVE_EN_CURSO) === "1";

    const ultima = Number(
      localStorage.getItem(CLAVE_ULTIMA)
    );

    const vieja =
      !ultima || Date.now() - ultima > LIMITE_MS;

    return !enCurso || vieja;
  } catch {
    // sin almacenamiento: se respeta la dirección, como antes
    return false;
  }
};

// Se decide una sola vez, al cargar la página (antes de que se marque
// cualquier actividad), y Mis gastos lo usa la primera vez que se abre.
let visitaNuevaPendiente = esVisitaNueva();

export const hayVisitaNuevaPendiente = () =>
  visitaNuevaPendiente;

export const descartarVisitaNueva = () => {
  visitaNuevaPendiente = false;
};

// Se llama en cada cambio de pantalla.
export const marcarActividad = () => {
  try {
    sessionStorage.setItem(CLAVE_EN_CURSO, "1");
    localStorage.setItem(
      CLAVE_ULTIMA,
      String(Date.now())
    );
  } catch {
    // sin almacenamiento: no pasa nada
  }
};
