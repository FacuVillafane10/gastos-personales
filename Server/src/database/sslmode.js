// La librería pg (pg-connection-string v2) trata sslmode=prefer, require y
// verify-ca como si fueran verify-full, y avisa en cada arranque que en la
// próxima versión mayor van a pasar a la semántica de libpq, que verifica
// menos. Para mantener la verificación completa del certificado y que no
// cambie al actualizar pg, se pide verify-full de forma explícita.
//
// Si la cadena ya pide compatibilidad con libpq (uselibpqcompat=true), o
// usa disable, no-verify o verify-full, se deja como está.
const MODOS_A_VERIFY_FULL = /([?&]sslmode=)(prefer|require|verify-ca)(?=&|#|$)/i;
const COMPATIBLE_CON_LIBPQ = /[?&]uselibpqcompat=true(?=&|#|$)/i;

export const fijarSslMode = (cadenaConexion) => {
  if (!cadenaConexion || COMPATIBLE_CON_LIBPQ.test(cadenaConexion)) {
    return cadenaConexion;
  }

  return cadenaConexion.replace(MODOS_A_VERIFY_FULL, "$1verify-full");
};
