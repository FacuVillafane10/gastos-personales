// Versión de sesión: cada persona tiene un número (usuarios.sesion_version)
// que se guarda en el token al ingresar. "Cerrar sesión en todos los
// dispositivos" lo sube en 1, y todos los tokens con el número anterior
// dejan de valer (incluido el del dispositivo desde donde se tocó).
//
// Los tokens emitidos antes de existir esta función no traen "sv":
// cuentan como versión 0, así nadie queda afuera al publicar el cambio.

export const versionDelToken = (payload) => {
  const sv = payload?.sv;

  return Number.isInteger(sv) && sv >= 0 ? sv : 0;
};

export const sesionVigente = (payload, versionActual) => {
  const actual = Number(versionActual ?? 0);

  if (!Number.isInteger(actual) || actual < 0) {
    return false;
  }

  return versionDelToken(payload) === actual;
};
