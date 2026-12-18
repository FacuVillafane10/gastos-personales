import "../styles/graficos.css";
import MontoAnimado from "./MontoAnimado";
import { useCascada } from "../hooks/useCascada";

// Duración de la animación de cada fila (ms)
const DURACION_FILA = 1900;

const formatearPorcentaje = (parte, total) => {
  if (total <= 0) return "0%";

  const valor = (parte / total) * 100;

  return valor > 0 && valor < 1
    ? "<1%"
    : `${Math.round(valor)}%`;
};

// Aviso del presupuesto: al 80 % "cerca", al 100 % "excedido".
const estadoPresupuesto = (categoria) => {
  if (!categoria.presupuesto) return null;

  const uso = categoria.total / categoria.presupuesto;

  if (uso >= 1) return "excedido";

  if (uso >= 0.8) return "cerca";

  return "bien";
};

// Una barra por categoría, de mayor a menor gasto. Se listan todas
// las categorías con gastos en el mes, sin agrupar ninguna.
const GastosPorCategoria = ({
  categorias,
  totalGeneral,
  mesAnterior,
  nombreMesAnterior,
  periodo,
  formatearDinero,
}) => {
  // Cada barra crece y su monto cuenta cuando ESA fila entra en pantalla
  // (una vez por mes abierto).
  const [refTarjeta, retrasos] = useCascada();

  const filas = [...(categorias || [])]
    .filter((categoria) => categoria.total > 0)
    .sort((a, b) => b.total - a.total);

  const suma = filas.reduce(
    (acumulado, categoria) =>
      acumulado + categoria.total,
    0
  );

  const maximo = filas.length
    ? filas[0].total
    : 0;

  // ---------- comparación con el mes anterior ----------

  let comparacion = null;

  if (mesAnterior && mesAnterior.total > 0) {
    const diferencia =
      totalGeneral - mesAnterior.total;

    const variacion =
      (diferencia / mesAnterior.total) * 100;

    const redondeada = Math.round(
      Math.abs(variacion)
    );

    if (Math.round(diferencia) === 0) {
      comparacion = {
        tipo: "igual",
        texto: `Igual que ${nombreMesAnterior}`,
      };
    } else if (redondeada === 0) {
      // menos de 0,5 %: se muestra la diferencia en pesos
      comparacion = {
        tipo: "igual",
        texto: `Casi igual que ${nombreMesAnterior} (${
          diferencia > 0 ? "+" : "−"
        }${formatearDinero(Math.abs(diferencia))})`,
      };
    } else if (variacion > 0) {
      comparacion = {
        tipo: "sube",
        texto: `${redondeada}% más que ${nombreMesAnterior}`,
      };
    } else {
      comparacion = {
        tipo: "baja",
        texto: `${redondeada}% menos que ${nombreMesAnterior}`,
      };
    }
  }

  // ---------- render ----------

  return (
    <section
      ref={refTarjeta}
      className="grafico-card"
    >

      <div className="grafico-encabezado">

        <div>

          <h3>
            ¿En qué se va la plata?
          </h3>

          <p className="grafico-subtitulo">
            Gastos de {periodo} por categoría
          </p>

        </div>

        {comparacion && (

          <p
            className={`grafico-comparacion comparacion-${comparacion.tipo}`}
          >

            <span aria-hidden="true">
              {comparacion.tipo === "sube"
                ? "▲"
                : comparacion.tipo === "baja"
                  ? "▼"
                  : "＝"}
            </span>

            {comparacion.texto}

            <small>
              {nombreMesAnterior.charAt(0).toUpperCase()}
              {nombreMesAnterior.slice(1)}:{" "}
              {formatearDinero(
                mesAnterior.total
              )}
            </small>

          </p>

        )}

      </div>


      {filas.length === 0 ? (

        <p className="sin-datos">
          Todavía no hay gastos cargados este mes.
        </p>

      ) : (

        <ul
          className="lista-categorias"
          aria-label="Gastos por categoría"
        >

          {filas.map((categoria) => {
            const sinCategoria =
              categoria.id === null;

            const clave = sinCategoria
              ? "sin-categoria"
              : String(categoria.id);

            const enPantalla = clave in retrasos;

            const estado = estadoPresupuesto(categoria);

            const retraso = retrasos[clave] ?? 0;

            return (

              <li
                key={clave}
                data-cascada={clave}
                className={
                  [
                    enPantalla ? "en-pantalla" : "",
                    estado ? `presupuesto-${estado}` : "",
                  ]
                    .filter(Boolean)
                    .join(" ") || undefined
                }
                title={`${
                  categoria.nombre
                }: ${formatearDinero(
                  categoria.total
                )} (${formatearPorcentaje(
                  categoria.total,
                  suma
                )})`}
                style={{ "--retraso": `${retraso}ms` }}
              >

                <div className="categoria-texto">

                  <span className="categoria-nombre">
                    {categoria.nombre}
                  </span>

                  <MontoAnimado
                    className="categoria-monto"
                    valor={categoria.total}
                    formatear={formatearDinero}
                    activo={enPantalla}
                    retraso={retraso}
                    duracion={DURACION_FILA}
                  />

                  <MontoAnimado
                    className="categoria-porcentaje"
                    valor={categoria.total}
                    formatear={(parte) =>
                      formatearPorcentaje(parte, suma)
                    }
                    activo={enPantalla}
                    retraso={retraso}
                    duracion={DURACION_FILA}
                  />

                </div>

                <span
                  className="categoria-pista"
                  aria-hidden="true"
                >

                  <span
                    className={`categoria-barra ${
                      sinCategoria
                        ? "barra-sin-categoria"
                        : ""
                    }`}
                    style={{
                      width: `${Math.max(
                        (categoria.total /
                          maximo) *
                          100,
                        1.5
                      )}%`,
                    }}
                  />

                </span>

                {estado && (

                  <p className="categoria-presupuesto">

                    {estado === "excedido" ? (
                      <b>
                        Te pasaste{" "}
                        {formatearDinero(
                          categoria.total -
                            categoria.presupuesto
                        )}
                      </b>
                    ) : estado === "cerca" ? (
                      <b>
                        Vas al{" "}
                        {Math.floor(
                          (categoria.total /
                            categoria.presupuesto) *
                            100
                        )}
                        % del presupuesto
                      </b>
                    ) : (
                      <span>
                        Quedan{" "}
                        {formatearDinero(
                          categoria.presupuesto -
                            categoria.total
                        )}
                      </span>
                    )}

                    <small>
                      Presupuesto{" "}
                      {formatearDinero(
                        categoria.presupuesto
                      )}
                    </small>

                  </p>

                )}

              </li>

            );
          })}

        </ul>

      )}

    </section>
  );
};

export default GastosPorCategoria;
