import "../styles/graficos.css";
import { Link } from "react-router";

// Cómo se compara un monto con el del mes anterior. tipo: "sube",
// "baja" o "igual" (para el color y la flecha).
const compararConAnterior = (
  { actual, anterior, diferencia, variacion },
  formatearDinero
) => {
  const signo = diferencia > 0 ? "+" : "−";

  const enPesos = `${signo}${formatearDinero(
    Math.abs(diferencia)
  )}`;

  if (Math.round(diferencia) === 0) {
    return {
      tipo: "igual",
      corto: actual === 0 ? "Sin gastos" : "Igual",
      porcentaje: null,
      enPesos: null,
    };
  }

  // El mes anterior no tuvo gastos: no hay porcentaje posible
  if (variacion === null || anterior <= 0) {
    return {
      tipo: "sube",
      corto: "Sin gastos el mes anterior",
      porcentaje: null,
      enPesos,
    };
  }

  const redondeada = Math.round(Math.abs(variacion));

  if (redondeada === 0) {
    return {
      tipo: "igual",
      corto: "Casi igual",
      porcentaje: null,
      enPesos,
    };
  }

  return {
    tipo: diferencia > 0 ? "sube" : "baja",
    corto: `${redondeada}% ${
      diferencia > 0 ? "más" : "menos"
    }`,
    porcentaje: redondeada,
    enPesos,
  };
};

const FLECHAS = {
  sube: "▲",
  baja: "▼",
  igual: "＝",
};

// Gastos de los orígenes marcados como tarjeta, este mes contra el
// anterior: el total arriba y una fila por tarjeta con sus dos barras.
const ComparativaTarjetas = ({
  tarjetas,
  periodo,
  nombresMeses,
  formatearDinero,
  enlaceAdministrar,
}) => {
  // Todavía no marcó ningún origen como tarjeta
  if (!tarjetas) {
    return (
      <section className="grafico-card tarjetas-vacio">

        <div>

          <h3>
            ¿Cómo vienen las tarjetas?
          </h3>

          <p className="grafico-subtitulo">
            Tildá “Tarjeta” en tus orígenes de tarjeta y acá vas a
            ver cuánto variaron contra el mes anterior.
          </p>

        </div>

        <Link
          to={enlaceAdministrar}
          className="boton-secundario"
        >
          Marcar tarjetas
        </Link>

      </section>
    );
  }

  const nombreAnterior =
    nombresMeses[tarjetas.mesAnterior.mes - 1];

  const total = compararConAnterior(
    tarjetas.total,
    formatearDinero
  );

  const maximo = Math.max(
    0,
    ...tarjetas.origenes.flatMap((origen) => [
      origen.actual,
      origen.anterior,
    ])
  );

  const ancho = (valor) =>
    maximo > 0 && valor > 0
      ? `${Math.max((valor / maximo) * 100, 1)}%`
      : "0%";

  return (
    <section className="grafico-card">

      <div className="grafico-encabezado">

        <div>

          <h3>
            ¿Cómo vienen las tarjetas?
          </h3>

          <p className="grafico-subtitulo">
            Gastos con tarjeta de {periodo} contra{" "}
            {nombreAnterior.toLowerCase()}
          </p>

        </div>

        <p
          className={`grafico-comparacion comparacion-${total.tipo}`}
        >

          <span aria-hidden="true">
            {FLECHAS[total.tipo]}
          </span>

          {total.porcentaje !== null
            ? `${total.corto} que ${nombreAnterior.toLowerCase()}`
            : total.corto}

          {total.enPesos && (
            <small>{total.enPesos}</small>
          )}

        </p>

      </div>


      <div className="tarjetas-totales">

        <div>
          <span>{periodo}</span>
          <strong>
            {formatearDinero(tarjetas.total.actual)}
          </strong>
        </div>

        <div>
          <span>{nombreAnterior}</span>
          <strong className="tarjetas-anterior">
            {formatearDinero(tarjetas.total.anterior)}
          </strong>
        </div>

      </div>


      <ul
        className="tarjetas-lista"
        aria-label="Gastos por tarjeta contra el mes anterior"
      >

        {tarjetas.origenes.map((origen) => {
          const comparacion = compararConAnterior(
            origen,
            formatearDinero
          );

          return (

            <li key={origen.id}>

              <div className="tarjetas-fila">

                <span className="tarjetas-nombre">
                  {origen.nombre}
                </span>

                <span
                  className={`tarjetas-variacion comparacion-${comparacion.tipo}`}
                >
                  <span aria-hidden="true">
                    {FLECHAS[comparacion.tipo]}
                  </span>{" "}
                  {comparacion.corto}
                  {comparacion.enPesos &&
                    ` (${comparacion.enPesos})`}
                </span>

              </div>

              <div className="tarjetas-barras">

                <span className="tarjetas-etiqueta">
                  Este mes
                </span>

                <span
                  className="tarjetas-pista"
                  aria-hidden="true"
                >
                  <span
                    className="tarjetas-barra"
                    style={{ width: ancho(origen.actual) }}
                  />
                </span>

                <span className="tarjetas-monto">
                  {formatearDinero(origen.actual)}
                </span>

                <span className="tarjetas-etiqueta">
                  {nombreAnterior.slice(0, 3)}.
                </span>

                <span
                  className="tarjetas-pista"
                  aria-hidden="true"
                >
                  <span
                    className="tarjetas-barra tarjetas-barra-anterior"
                    style={{ width: ancho(origen.anterior) }}
                  />
                </span>

                <span className="tarjetas-monto tarjetas-anterior">
                  {formatearDinero(origen.anterior)}
                </span>

              </div>

            </li>

          );
        })}

      </ul>

    </section>
  );
};

export default ComparativaTarjetas;
