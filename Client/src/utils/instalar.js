// Instalar la app en el celular (como en el sitio de Godoy Cruz).
//
// - Android, y Chrome/Edge en general: el navegador avisa que se puede
//   instalar (beforeinstallprompt) y el botón abre su propia ventana.
// - iPhone/iPad: no se puede instalar desde la página; se muestran los
//   pasos (Compartir → Agregar a inicio).
// - Ya instalada, o en un navegador que no la puede instalar (Firefox,
//   Instagram...): no se ofrece.
//
// Se importa en main.jsx para no perder el aviso del navegador, que
// puede llegar antes de que se dibujen los componentes.

const CLAVE_VISITAS = "instalar-visitas";
const CLAVE_CERRADA = "instalar-cerrada";

const guardado = {
  leer(clave) {
    try {
      return localStorage.getItem(clave);
    } catch {
      return null;
    }
  },

  escribir(clave, valor) {
    try {
      localStorage.setItem(clave, valor);
    } catch {
      // modo privado: no se recuerda
    }
  },
};

const ua = navigator.userAgent;

// iPadOS se presenta como Mac: se distingue por la pantalla táctil.
const esIOS =
  /iPhone|iPad|iPod/.test(ua) ||
  (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

// Navegadores dentro de otras apps: no ofrecen "Agregar a inicio".
const enOtraApp = /FBAN|FBAV|Instagram|Line\/|GSA\//.test(ua);

export const pasosIOS = esIOS && !enOtraApp;

const instalada = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  navigator.standalone === true;

// Una visita por sesión del navegador, no una por página.
const contarVisita = () => {
  try {
    if (sessionStorage.getItem(CLAVE_VISITAS)) {
      return Number(guardado.leer(CLAVE_VISITAS) ?? 1);
    }

    sessionStorage.setItem(CLAVE_VISITAS, "1");
  } catch {
    return 1;
  }

  const visitas = Number(guardado.leer(CLAVE_VISITAS) ?? 0) + 1;

  guardado.escribir(CLAVE_VISITAS, String(visitas));

  return visitas;
};

const visitas = contarVisita();

// Aviso del navegador guardado para usarlo al tocar "Instalar"
let pedido = null;

let yaInstalada = instalada();

const avisar = new Set();

const notificar = () => avisar.forEach((funcion) => funcion());

window.addEventListener("beforeinstallprompt", (event) => {
  // En lugar de la barra del navegador, la tarjeta y el link del pie
  event.preventDefault();

  pedido = event;

  notificar();
});

window.addEventListener("appinstalled", () => {
  yaInstalada = true;
  pedido = null;

  guardado.escribir(CLAVE_CERRADA, "1");

  notificar();
});

export const suscribir = (funcion) => {
  avisar.add(funcion);

  return () => avisar.delete(funcion);
};

// Estado actual (para useSyncExternalStore: mismo texto si no cambió)
export const estadoInstalar = () => {
  const sePuede =
    !yaInstalada && (pedido !== null || pasosIOS);

  const tarjeta =
    sePuede &&
    visitas >= 2 &&
    !guardado.leer(CLAVE_CERRADA) &&
    window.matchMedia("(pointer: coarse)").matches;

  return `${sePuede ? 1 : 0}${tarjeta ? 1 : 0}`;
};

// "Ahora no": la tarjeta no vuelve (el link del pie sigue).
export const cerrarTarjeta = () => {
  guardado.escribir(CLAVE_CERRADA, "1");

  notificar();
};

// Abre la ventana del navegador. Devuelve "pasos" si hay que mostrar
// los pasos de iPhone.
export const instalar = async () => {
  if (pedido) {
    const aviso = pedido;

    // el navegador permite usarlo una sola vez
    pedido = null;

    await aviso.prompt();

    const { outcome } = await aviso.userChoice;

    if (outcome === "accepted") {
      yaInstalada = true;

      guardado.escribir(CLAVE_CERRADA, "1");
    }

    notificar();

    return outcome;
  }

  return pasosIOS ? "pasos" : null;
};

// Solo en producción: en desarrollo el service worker guardaría
// archivos viejos de Vite.
export const registrarServiceWorker = () => {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) {
    return;
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Sin service worker la app funciona igual.
    });
  });
};
