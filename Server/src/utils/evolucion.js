// Arma la evolución mensual a partir de las filas de la consulta
// (una por mes, ya en orden). Cada gasto cuenta en un solo grupo:
// primero cuotas, después fijos y el resto en "otros".
export const armarEvolucion = (filas) =>
  filas.map((fila) => {
    const cuotas = Number(fila.cuotas) || 0;
    const fijos = Number(fila.fijos) || 0;
    const otros = Number(fila.otros) || 0;

    return {
      anio: Number(fila.anio),
      mes: Number(fila.mes),
      cuotas,
      fijos,
      otros,
      total: cuotas + fijos + otros,
    };
  });
