// Recuerda que en este dispositivo hay una sesión iniciada, para abrir
// cada sección sin esperar a verificarla. Es solo una pista (no es el
// token ni da acceso a nada): el servidor controla la sesión en cada
// pedido y, si ya no vale, se vuelve al login.

const CLAVE = "sesion-iniciada";

// Respaldo para el modo privado, donde localStorage puede fallar
let iniciada = false;

export const haySesionIniciada = () => {
  try {
    return localStorage.getItem(CLAVE) === "1";
  } catch {
    return iniciada;
  }
};

export const recordarSesion = () => {
  iniciada = true;

  try {
    localStorage.setItem(CLAVE, "1");
  } catch {
    // modo privado: se recuerda hasta recargar
  }
};

export const olvidarSesion = () => {
  iniciada = false;

  try {
    localStorage.removeItem(CLAVE);
  } catch {
    // modo privado
  }
};
