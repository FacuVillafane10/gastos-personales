import "../styles/graficos.css";
import MontoAnimado from "./MontoAnimado";
import { useCascada } from "../hooks/useCascada";

// Duración de la animación de cada barra (ms)
const DURACION_BARRA = 1900;

// Orden de abajo hacia arriba dentro de cada barra
const GRUPOS = [
  { clave: "fijos", nombre: "Gastos fijos" },
  { clave: "cuotas", nombre: "Cuotas" },
  { clave: "otros", nombre: "Resto" },
];

// Monto corto para encima de cada barra ($ 1,2 M, $ 345 mil)
const formatearCorto = (valor) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(valor);

// Barras apiladas con el total de cada uno de los últimos meses:
// gastos fijos, cuotas y el resto.
const EvolucionGastos = ({
  evolucion,
  nombresMeses,
  formatearDinero,
}) => {
  // Cada barra crece y su monto cuenta cuando ESA barra entra en
  // pantalla (una vez por mes abierto).
  const [refTarjeta, retrasos] = useCascada({
    paso: 110,
  });

  const meses = evolucion?.meses || [];

  const maximo = Math.max(
    0,
    ...meses.map((mes) => mes.total)
  );

  const ultimo = meses[meses.length - 1];

  const nombreMes = (mes) =>
    `${nombresMeses[mes.mes - 1]} ${mes.anio}`;

  const detalle = (mes) =>
    [
      `${nombreMes(mes)}: ${formatearDinero(mes.total)}`,
      ...GRUPOS.map(
        (grupo) =>
          `${grupo.nombre}: ${formatearDinero(
            mes[grupo.clave]
          )}`
      ),
    ].join("\n");

  return (
    <section
      ref={refTarjeta}
      className="grafico-card"
    >

      <div className="grafico-encabezado">

        <div>

          <h3>
            ¿Cómo viene el gasto?
          </h3>

          <p className="grafico-subtitulo">
            {meses.length > 0
              ? `Total de los últimos ${meses.length} meses hasta ${nombreMes(ultimo)}`
              : "Total de los últimos meses"}
          </p>

        </div>

        <ul
          className="evolucion-leyenda"
          aria-hidden="true"
        >

          {[...GRUPOS].reverse().map((grupo) => (

            <li key={grupo.clave}>

              <span
                className={`evolucion-muestra evolucion-${grupo.clave}`}
              />

              {grupo.nombre}

            </li>

          ))}

        </ul>

      </div>


      {maximo <= 0 ? (

        <p className="sin-datos">
          Todavía no hay gastos en estos meses.
        </p>

      ) : (

        <ul
          className="evolucion-barras"
          aria-label="Total gastado por mes"
        >

          {meses.map((mes, indice) => {
            const clave = `${mes.anio}-${mes.mes}`;

            const enPantalla = clave in retrasos;

            const retraso = retrasos[clave] ?? 0;

            const esActual =
              indice === meses.length - 1;

            // Un monto negativo (devoluciones) no se dibuja
            const partes = GRUPOS.map((grupo) => ({
              ...grupo,
              valor: Math.max(mes[grupo.clave], 0),
            })).filter((parte) => parte.valor > 0);

            const suma = partes.reduce(
              (acumulado, parte) =>
                acumulado + parte.valor,
              0
            );

            const alto =
              suma > 0
                ? Math.max((suma / maximo) * 100, 2)
                : 0;

            return (

              <li
                key={clave}
                data-cascada={clave}
                className={[
                  enPantalla ? "en-pantalla" : "",
                  esActual ? "evolucion-actual" : "",
                ]
                  .filter(Boolean)
                  .join(" ") || undefined}
                style={{ "--retraso": `${retraso}ms` }}
                title={detalle(mes)}
              >

                <span className="solo-lectores">
                  {detalle(mes).replaceAll("\n", ". ")}
                </span>

                <MontoAnimado
                  className="evolucion-monto"
                  valor={mes.total}
                  formatear={formatearCorto}
                  activo={enPantalla}
                  retraso={retraso}
                  duracion={DURACION_BARRA}
                />

                <span
                  className="evolucion-pista"
                  aria-hidden="true"
                >

                  <span
                    className="evolucion-columna"
                    style={{ height: `${alto}%` }}
                  >

                    {partes.map((parte) => (

                      <span
                        key={parte.clave}
                        className={`evolucion-parte evolucion-${parte.clave}`}
                        style={{
                          flexGrow: parte.valor,
                        }}
                      />

                    ))}

                  </span>

                </span>

                <span
                  className="evolucion-mes"
                  aria-hidden="true"
                >
                  {nombresMeses[mes.mes - 1].slice(0, 3)}{" "}
                  {String(mes.anio).slice(2)}
                </span>

              </li>

            );
          })}

        </ul>

      )}

    </section>
  );
};

export default EvolucionGastos;
