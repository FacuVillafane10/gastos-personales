import { formatearMonto } from "../utils/moneda";

// Lista con tildes para elegir uno, varios o todos los gastos antes de
// una acción (copiar de otro mes, cargar cuotas siguientes).
// items: [{ clave, descripcion, monto, detalle?, nota?, bloqueado? }]
//   detalle: texto chico al lado (ej. "Cuota 3/6")
//   nota: aviso debajo (ej. "Ya está en este mes")
//   bloqueado: no se puede elegir (se muestra apagado)
// elegidos: Set de claves. onCambiar recibe el Set nuevo.
const ElegirGastos = ({
  items,
  elegidos,
  onCambiar,
  disabled = false,
}) => {
  const elegibles = items.filter((item) => !item.bloqueado);

  const cantidad = elegibles.filter((item) =>
    elegidos.has(item.clave)
  ).length;

  const cambiar = (clave, valor) => {
    const nuevos = new Set(elegidos);

    if (valor) nuevos.add(clave);
    else nuevos.delete(clave);

    onCambiar(nuevos);
  };

  return (
    <div className="elegir-gastos">

      <div className="elegir-gastos-acciones">

        <span>
          {cantidad} de {elegibles.length} elegido
          {elegibles.length === 1 ? "" : "s"}
        </span>

        <button
          type="button"
          className="boton-texto"
          disabled={disabled || cantidad === elegibles.length}
          onClick={() =>
            onCambiar(
              new Set(elegibles.map((item) => item.clave))
            )
          }
        >
          Todos
        </button>

        <button
          type="button"
          className="boton-texto"
          disabled={disabled || cantidad === 0}
          onClick={() => onCambiar(new Set())}
        >
          Ninguno
        </button>

      </div>

      <ul>
        {items.map((item) => (
          <li
            key={item.clave}
            className={item.bloqueado ? "bloqueado" : ""}
          >
            <label>
              <input
                type="checkbox"
                checked={
                  !item.bloqueado && elegidos.has(item.clave)
                }
                disabled={disabled || item.bloqueado}
                onChange={(event) =>
                  cambiar(item.clave, event.target.checked)
                }
              />

              <span className="elegir-gastos-descripcion">
                {item.descripcion || "(sin descripción)"}
                {item.detalle && <small> · {item.detalle}</small>}
              </span>

              <span className="elegir-gastos-monto">
                {formatearMonto(Number(item.monto) || 0)}
              </span>
            </label>

            {item.nota && <small>{item.nota}</small>}
          </li>
        ))}
      </ul>

    </div>
  );
};

export default ElegirGastos;
