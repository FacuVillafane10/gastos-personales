import "../styles/graficos.css";
import MontoAnimado from "./MontoAnimado";
import { useEnPantalla } from "../hooks/useEnPantalla";

const MESES_VISIBLES = 6;

// Escalonado entre meses al animar (ms)
const PASO_MES = 80;

const CuotasPendientes = ({
  cuotas,
  periodo,
  nombresMeses,
  formatearDinero,
}) => {
  // El total cuenta y las barras crecen al entrar en pantalla
  const [refTarjeta, enPantalla] = useEnPantalla();

  if (!cuotas) {
    return (
      <section className="grafico-card">

        <div className="grafico-encabezado">

          <div>

            <h3>
              Cuotas pendientes
            </h3>

            <p className="grafico-subtitulo">
              No tenés cuotas por pagar después de{" "}
              {periodo}.
            </p>

          </div>

        </div>

      </section>
    );
  }

  const visibles = cuotas.porMes.slice(
    0,
    MESES_VISIBLES
  );

  const maximo = Math.max(
    ...visibles.map((mes) => mes.total)
  );

  const mesesTotales =
    cuotas.ultimoMes.anio * 12 +
    cuotas.ultimoMes.mes -
    (cuotas.porMes[0].anio * 12 +
      cuotas.porMes[0].mes) +
    1;

  const mesesOcultos = Math.max(
    mesesTotales - visibles.length,
    0
  );

  const nombreUltimo = `${
    nombresMeses[cuotas.ultimoMes.mes - 1]
  } ${cuotas.ultimoMes.anio}`;

  return (
    <section
      ref={refTarjeta}
      className={
        enPantalla
          ? "grafico-card en-pantalla"
          : "grafico-card"
      }
    >

      <div className="grafico-encabezado">

        <div>

          <h3>
            Cuotas pendientes
          </h3>

          <p className="grafico-subtitulo">
            Lo que ya tenés comprometido después
            de {periodo}
          </p>

        </div>

      </div>


      <div className="cuotas-resumen">

        <strong className="cuotas-total">
          <MontoAnimado
            valor={cuotas.total}
            formatear={formatearDinero}
            activo={enPantalla}
            duracion={1100}
          />
        </strong>

        <p>
          en {cuotas.cantidadCuotas} cuota
          {cuotas.cantidadCuotas === 1 ? "" : "s"}{" "}
          de {cuotas.cantidadCompras} compra
          {cuotas.cantidadCompras === 1 ? "" : "s"}.
          La última vence en{" "}
          <b>{nombreUltimo}</b>.
        </p>

      </div>


      <ul
        className="cuotas-meses"
        aria-label="Cuotas por mes"
      >

        {visibles.map((mes, indice) => (

          <li
            key={`${mes.anio}-${mes.mes}`}
            style={{
              "--retraso": `${indice * PASO_MES}ms`,
            }}
            title={`${
              nombresMeses[mes.mes - 1]
            } ${mes.anio}: ${formatearDinero(
              mes.total
            )}`}
          >

            <span className="cuotas-mes-nombre">
              {nombresMeses[mes.mes - 1].slice(0, 3)}{" "}
              {String(mes.anio).slice(2)}
            </span>

            <span className="cuotas-barra-pista">

              <span
                className="cuotas-barra"
                style={{
                  width: `${Math.max(
                    (mes.total / maximo) * 100,
                    2
                  )}%`,
                }}
              />

            </span>

            <MontoAnimado
              className="cuotas-mes-monto"
              valor={mes.total}
              formatear={formatearDinero}
              activo={enPantalla}
              retraso={indice * PASO_MES}
            />

          </li>

        ))}

      </ul>

      {mesesOcultos > 0 && (

        <p className="cuotas-nota">
          y {mesesOcultos} mes
          {mesesOcultos === 1 ? "" : "es"} más hasta{" "}
          {nombreUltimo}
        </p>

      )}

    </section>
  );
};

export default CuotasPendientes;
