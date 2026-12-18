import "../styles/graficos.css";
import { formatearMonto } from "../utils/moneda";

// Cobros que se repiten igual todos los meses (Netflix, Spotify...):
// cuánto suman por mes y por año, y una fila por cada uno. El servidor
// decide qué es una suscripción (ver Server/src/utils/suscripciones.js).
const Suscripciones = ({
  datos,
  formatearDinero,
}) => {
  const { suscripciones, totalMensual, totalAnual, mesesRevisados } =
    datos;

  if (suscripciones.length === 0) {
    return (
      <section className="grafico-card">

        <div className="grafico-encabezado">

          <div>

            <h3>
              Suscripciones
            </h3>

            <p className="grafico-subtitulo">
              No encontré cobros que se repitan igual todos los
              meses. Aparecen acá cuando el mismo cobro está en al
              menos 3 de los últimos {mesesRevisados} meses.
            </p>

          </div>

        </div>

      </section>
    );
  }

  const cantidad = suscripciones.length;

  return (
    <section className="grafico-card">

      <div className="grafico-encabezado">

        <div>

          <h3>
            Suscripciones
          </h3>

          <p className="grafico-subtitulo">
            {cantidad === 1
              ? "1 cobro que se repite"
              : `${cantidad} cobros que se repiten`}{" "}
            igual todos los meses
          </p>

        </div>

      </div>


      <div className="tarjetas-totales">

        <div>
          <span>Por mes</span>
          <strong>{formatearDinero(totalMensual)}</strong>
        </div>

        <div>
          <span>Por año</span>
          <strong>{formatearDinero(totalAnual)}</strong>
        </div>

      </div>


      <ul
        className="tarjetas-lista"
        aria-label="Suscripciones detectadas"
      >

        {suscripciones.map((suscripcion) => (

          <li
            key={`${suscripcion.descripcion}-${suscripcion.origenId}`}
          >

            <div className="tarjetas-fila">

              <span className="tarjetas-nombre">
                {suscripcion.descripcion}
              </span>

              <span className="suscripcion-monto">
                {formatearDinero(suscripcion.montoMensual)}
                {suscripcion.montoUsd !== null && (
                  <small>
                    {" "}
                    ({formatearMonto(suscripcion.montoUsd, "USD")})
                  </small>
                )}
              </span>

            </div>

            <span className="suscripcion-detalle">
              {suscripcion.origen} · en {suscripcion.meses} de los
              últimos {mesesRevisados} meses
            </span>

          </li>

        ))}

      </ul>


      <p className="suscripcion-nota">
        El importe es el del último cobro. No incluye tus gastos
        fijos ni las compras en cuotas.
      </p>

    </section>
  );
};

export default Suscripciones;
