import MontoAnimado from "./MontoAnimado";

// Barra horizontal que reparte un total en tramos (pagado, falta pagar,
// ahorro, lo que queda...). El largo de cada tramo es proporcional a su
// monto; debajo va la referencia con el nombre y el monto de cada uno.
// tramos: [{ clave, etiqueta, monto, detalle? }]; los de monto <= 0 no se
// dibujan ni se listan.
const BarraReparto = ({
  tramos,
  formatearDinero,
  className = "",
}) => {
  const visibles = tramos.filter(
    (tramo) => tramo.monto > 0
  );

  const total = visibles.reduce(
    (suma, tramo) => suma + tramo.monto,
    0
  );

  if (total <= 0) {
    return null;
  }

  return (
    <div className={`barra-reparto ${className}`}>

      {/* La referencia de abajo ya dice lo mismo en texto */}
      <div
        className="barra-reparto-pista"
        aria-hidden="true"
      >
        {visibles.map((tramo) => (
          <span
            key={tramo.clave}
            className={`barra-tramo tramo-${tramo.clave}`}
            style={{
              flexGrow: tramo.monto,
            }}
          />
        ))}
      </div>

      {/* los montos cuentan mientras la barra se descubre */}
      <ul className="barra-reparto-referencias">
        {visibles.map((tramo, indice) => (
          <li
            key={tramo.clave}
            className={`tramo-${tramo.clave}`}
          >
            <span className="barra-reparto-etiqueta">
              {tramo.etiqueta}
            </span>

            <b>
              <MontoAnimado
                valor={tramo.monto}
                formatear={formatearDinero}
                retraso={indice * 120}
                duracion={1200}
              />
            </b>

            {tramo.detalle && (
              <small>
                {tramo.detalle}
              </small>
            )}
          </li>
        ))}
      </ul>

    </div>
  );
};

export default BarraReparto;
