import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  useNavigate,
  useSearchParams,
} from "react-router";

import "../styles/administrar.css";

import CampoImporte from "../components/CampoImporte";
import MenuAcciones, {
  IconoPuntos,
} from "../components/MenuAcciones";

import { formatearMonto } from "../utils/moneda";

import {
  actualizarCategoria,
  actualizarGastoFijo,
  actualizarOrigen,
  actualizarRegla,
  cancelarInvitacionFamilia,
  crearCategoria,
  elegirFamilia,
  crearOrigen,
  crearRegla,
  eliminarCategoria,
  eliminarGastoFijo,
  eliminarOrigen,
  eliminarRegla,
  guardarPresupuestoCategoria,
  invitarAFamilia,
  obtenerCategorias,
  obtenerFamilia,
  obtenerGastosFijos,
  obtenerOrigenes,
  obtenerPapelera,
  obtenerReglas,
  quitarMiembroFamilia,
  restaurarCategoriaPapelera,
  restaurarGastoPapelera,
  restaurarOrigenPapelera,
  salirDeFamilia,
} from "../services/api";

const ordenarPorNombre = (lista) =>
  [...lista].sort((a, b) =>
    a.nombre.localeCompare(b.nombre, "es", {
      sensitivity: "base",
    })
  );

// Lista con alta, renombre y baja. Se usa para orígenes y categorías.
// tilde (opcional): una casilla por fila, por ejemplo "Tarjeta" en los
// orígenes. { etiqueta, campo, ayuda, onCambiar(item, marcado) }
const ListaEditable = ({
  titulo,
  descripcion,
  placeholder,
  items,
  tilde,
  onCrear,
  onRenombrar,
  onPedirEliminar,
}) => {
  const [nuevo, setNuevo] = useState("");

  const [nuevoMarcado, setNuevoMarcado] =
    useState(false);

  // id de la fila cuyo tilde se está guardando
  const [guardandoTilde, setGuardandoTilde] =
    useState(null);

  // { id, mensaje } si falló el último cambio de tilde
  const [errorTilde, setErrorTilde] =
    useState(null);

  const [errorNuevo, setErrorNuevo] =
    useState("");

  const [creando, setCreando] = useState(false);

  const [editandoId, setEditandoId] =
    useState(null);

  const [nombreEditado, setNombreEditado] =
    useState("");

  const [errorFila, setErrorFila] = useState("");

  const [guardandoFila, setGuardandoFila] =
    useState(false);

  const crear = async (event) => {
    event.preventDefault();

    const nombre = nuevo.trim();

    if (!nombre) {
      setErrorNuevo("Escribí un nombre.");

      return;
    }

    try {
      setCreando(true);
      setErrorNuevo("");

      await onCrear(
        nombre,
        tilde ? nuevoMarcado : undefined
      );

      setNuevo("");
      setNuevoMarcado(false);
    } catch (error) {
      setErrorNuevo(error.message);
    } finally {
      setCreando(false);
    }
  };

  const cambiarTilde = async (item, marcado) => {
    try {
      setGuardandoTilde(item.id);
      setErrorTilde(null);

      await tilde.onCambiar(item, marcado);
    } catch (error) {
      setErrorTilde({
        id: item.id,
        mensaje: error.message,
      });
    } finally {
      setGuardandoTilde(null);
    }
  };

  const empezarEdicion = (item) => {
    setEditandoId(item.id);
    setNombreEditado(item.nombre);
    setErrorFila("");
  };

  const cancelarEdicion = () => {
    setEditandoId(null);
    setErrorFila("");
  };

  const guardarEdicion = async (event) => {
    event.preventDefault();

    const nombre = nombreEditado.trim();

    if (!nombre) {
      setErrorFila("El nombre no puede quedar vacío.");

      return;
    }

    try {
      setGuardandoFila(true);
      setErrorFila("");

      await onRenombrar(editandoId, nombre);

      setEditandoId(null);
    } catch (error) {
      setErrorFila(error.message);
    } finally {
      setGuardandoFila(false);
    }
  };

  return (
    <section className="admin-card">

      <div className="admin-encabezado">

        <h2>{titulo}</h2>

        <p>{descripcion}</p>

      </div>


      <form
        className="admin-alta"
        onSubmit={crear}
      >

        <input
          type="text"
          className="campo-input"
          placeholder={placeholder}
          maxLength={100}
          value={nuevo}
          onChange={(event) =>
            setNuevo(event.target.value)
          }
          aria-label={`Nuevo: ${titulo}`}
        />

        {tilde && (
          <label className="admin-tilde">
            <input
              type="checkbox"
              checked={nuevoMarcado}
              onChange={(event) =>
                setNuevoMarcado(event.target.checked)
              }
            />
            {tilde.etiqueta}
          </label>
        )}

        <button
          type="submit"
          className="boton-agregar"
          disabled={creando}
        >
          {creando ? "Agregando..." : "+ Agregar"}
        </button>

      </form>

      {errorNuevo && (
        <p className="modal-error">
          {errorNuevo}
        </p>
      )}


      {items.length === 0 ? (

        <p className="sin-datos">
          Todavía no hay ninguno.
        </p>

      ) : (

        <ul className="admin-lista">

          {items.map((item) => (

            <li key={item.id}>

              {editandoId === item.id ? (

                <form
                  className="admin-edicion"
                  onSubmit={guardarEdicion}
                >

                  <input
                    type="text"
                    className="campo-input"
                    maxLength={100}
                    value={nombreEditado}
                    autoFocus
                    onChange={(event) =>
                      setNombreEditado(
                        event.target.value
                      )
                    }
                    aria-label="Nuevo nombre"
                  />

                  <div className="admin-botones">

                    <button
                      type="button"
                      className="boton-cancelar"
                      onClick={cancelarEdicion}
                      disabled={guardandoFila}
                    >
                      Cancelar
                    </button>

                    <button
                      type="submit"
                      className="boton-guardar"
                      disabled={guardandoFila}
                    >
                      {guardandoFila
                        ? "Guardando..."
                        : "Guardar"}
                    </button>

                  </div>

                  {errorFila && (
                    <p className="modal-error admin-error-fila">
                      {errorFila}
                    </p>
                  )}

                </form>

              ) : (

                <div className="admin-fila">

                  <span className="admin-nombre">
                    {item.nombre}
                  </span>

                  <div className="admin-fila-acciones">

                    {tilde && (
                      <label
                        className="admin-tilde"
                        title={tilde.ayuda}
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(
                            item[tilde.campo]
                          )}
                          disabled={
                            guardandoTilde === item.id
                          }
                          onChange={(event) =>
                            cambiarTilde(
                              item,
                              event.target.checked
                            )
                          }
                          aria-label={`${tilde.etiqueta}: ${item.nombre}`}
                        />
                        {tilde.etiqueta}
                      </label>
                    )}

                    <MenuAcciones
                      className="boton-secundario boton-menu-fila"
                      etiqueta={<IconoPuntos />}
                      ariaLabel={`Acciones de ${item.nombre}`}
                      opciones={[
                        {
                          texto: "Renombrar",
                          onClick: () =>
                            empezarEdicion(item),
                        },
                        {
                          texto: "Eliminar",
                          onClick: () =>
                            onPedirEliminar(item),
                          peligro: true,
                        },
                      ]}
                    />

                  </div>

                </div>

              )}

              {errorTilde?.id === item.id && (
                <p className="modal-error admin-error-fila">
                  {errorTilde.mensaje}
                </p>
              )}

            </li>

          ))}

        </ul>

      )}

    </section>
  );
};

// Formulario de una regla (alta y edición).
const FormRegla = ({
  inicial,
  categorias,
  textoBoton,
  onGuardar,
  onCancelar,
}) => {
  const [regla, setRegla] = useState(inicial);

  const [error, setError] = useState("");

  const [guardando, setGuardando] = useState(false);

  const enviar = async (event) => {
    event.preventDefault();

    try {
      setGuardando(true);
      setError("");

      await onGuardar({
        patron: regla.patron,
        nombre: regla.nombre,
        categoriaId: Number(regla.categoriaId) || null,
      });

      if (!onCancelar) {
        setRegla({ patron: "", nombre: "", categoriaId: "" });
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form className="form-regla-admin" onSubmit={enviar}>

      <label>
        <span>Si empieza con</span>

        <input
          type="text"
          className="campo-input"
          maxLength={100}
          placeholder="Ej: TRIUNFO SEG. 402-094"
          value={regla.patron}
          onChange={(event) =>
            setRegla({ ...regla, patron: event.target.value })
          }
        />
      </label>

      <label>
        <span>Llamarlo</span>

        <input
          type="text"
          className="campo-input"
          maxLength={255}
          placeholder="Ej: Seguro auto"
          value={regla.nombre}
          onChange={(event) =>
            setRegla({ ...regla, nombre: event.target.value })
          }
        />
      </label>

      <label>
        <span>Categoría</span>

        <select
          className={
            regla.categoriaId
              ? "campo-input"
              : "campo-input sin-valor"
          }
          value={regla.categoriaId}
          onChange={(event) =>
            setRegla({ ...regla, categoriaId: event.target.value })
          }
        >
          <option value="">Sin categoría</option>

          {categorias.map((categoria) => (
            <option key={categoria.id} value={categoria.id}>
              {categoria.nombre}
            </option>
          ))}
        </select>
      </label>

      {onCancelar ? (

        <div className="admin-botones">

          <button
            type="button"
            className="boton-cancelar"
            onClick={onCancelar}
            disabled={guardando}
          >
            Cancelar
          </button>

          <button
            type="submit"
            className="boton-guardar"
            disabled={guardando}
          >
            {guardando ? "Guardando..." : textoBoton}
          </button>

        </div>

      ) : (

        <button
          type="submit"
          className="boton-agregar"
          disabled={guardando}
        >
          {guardando ? "Agregando..." : textoBoton}
        </button>

      )}

      {error && (
        <p className="modal-error admin-error-fila">
          {error}
        </p>
      )}

    </form>
  );
};

// Gastos que se cargan solos cada mes. Se marcan desde Movimientos
// ("Fijo"); acá se edita el importe/día, se pausan o se borran.
const SeccionFijos = ({ fijos, onCambio }) => {
  const [editando, setEditando] = useState(null);

  const [borrandoId, setBorrandoId] = useState(null);

  const [ocupadoId, setOcupadoId] = useState(null);

  const [error, setError] = useState("");

  const ejecutar = async (id, accion) => {
    try {
      setOcupadoId(id);
      setError("");

      await accion();

      await onCambio();
    } catch (error) {
      setError(error.message);
    } finally {
      setOcupadoId(null);
    }
  };

  const guardarEdicion = (event) => {
    event.preventDefault();

    ejecutar(editando.id, async () => {
      await actualizarGastoFijo(editando.id, {
        descripcion: editando.descripcion,
        dia: Number(editando.dia),
        ...(editando.enUsd
          ? {
              montoUsd: Number(editando.montoUsd),
              cotizacion: Number(editando.cotizacion),
            }
          : { monto: Number(editando.monto) }),
      });

      setEditando(null);
    });
  };

  return (
    <section className="admin-card admin-reglas">

      <div className="admin-encabezado">

        <h2>Gastos fijos</h2>

        <p>
          Se cargan solos en cada mes al abrirlo, con el importe del
          último mes (los de dólares, con la cotización del último mes:
          si la cambiás en el gasto del mes, queda para los siguientes). Para agregar uno, abrí el origen y tocá “Fijo” en
          la fila del gasto (en el celular, tocá la fila primero). Los
          gastos en cuotas no pueden ser fijos. Si lo eliminás deja de
          repetirse, pero los gastos ya cargados quedan.
        </p>

      </div>

      {error && (
        <p className="modal-error">{error}</p>
      )}

      {fijos.length === 0 ? (

        <p className="sin-datos">
          Todavía no hay ninguno.
        </p>

      ) : (

        <ul className="admin-lista">

          {fijos.map((fijo) => (

            <li key={fijo.id}>

              {editando?.id === fijo.id ? (

                <form
                  className="form-fijo"
                  onSubmit={guardarEdicion}
                >

                  <label>
                    <span>Descripción</span>

                    <input
                      type="text"
                      className="campo-input"
                      maxLength={255}
                      value={editando.descripcion}
                      onChange={(event) =>
                        setEditando({
                          ...editando,
                          descripcion: event.target.value,
                        })
                      }
                    />
                  </label>

                  {editando.enUsd ? (

                    <>
                      <label>
                        <span>Importe en US$</span>

                        <CampoImporte
                          className="campo-input"
                          value={editando.montoUsd}
                          onChange={(valor) =>
                            setEditando({
                              ...editando,
                              montoUsd: valor,
                            })
                          }
                        />
                      </label>

                      <label>
                        <span>Cotización</span>

                        <CampoImporte
                          className="campo-input"
                          value={editando.cotizacion}
                          onChange={(valor) =>
                            setEditando({
                              ...editando,
                              cotizacion: valor,
                            })
                          }
                        />
                      </label>
                    </>

                  ) : (

                  <label>
                    <span>Importe</span>

                    <CampoImporte
                      className="campo-input"
                      value={editando.monto}
                      onChange={(valor) =>
                        setEditando({
                          ...editando,
                          monto: valor,
                        })
                      }
                    />
                  </label>

                  )}

                  <label>
                    <span>Día del mes</span>

                    <input
                      type="number"
                      className="campo-input"
                      min="1"
                      max="31"
                      inputMode="numeric"
                      value={editando.dia}
                      onChange={(event) =>
                        setEditando({
                          ...editando,
                          dia: event.target.value,
                        })
                      }
                    />
                  </label>

                  <div className="admin-botones">

                    <button
                      type="button"
                      className="boton-cancelar"
                      onClick={() => setEditando(null)}
                      disabled={ocupadoId === fijo.id}
                    >
                      Cancelar
                    </button>

                    <button
                      type="submit"
                      className="boton-guardar"
                      disabled={ocupadoId === fijo.id}
                    >
                      {ocupadoId === fijo.id
                        ? "Guardando..."
                        : "Guardar"}
                    </button>

                  </div>

                </form>

              ) : (

                <div className="admin-fila">

                  <span className="admin-nombre fijo-texto">

                    <b>{fijo.descripcion}</b>

                    {!fijo.activo && (
                      <span className="fijo-pausado">
                        Pausado
                      </span>
                    )}

                    <small>
                      {fijo.origen} · día {fijo.dia} ·{" "}
                      {fijo.monto_usd !== null
                        ? `US$ ${fijo.monto_usd.toLocaleString(
                            "es-AR",
                            { minimumFractionDigits: 2 }
                          )} × ${fijo.cotizacion.toLocaleString(
                            "es-AR",
                            { minimumFractionDigits: 2 }
                          )} = ${formatearMonto(fijo.monto)}`
                        : formatearMonto(fijo.monto)}
                      {fijo.categoria && ` · ${fijo.categoria}`}
                    </small>

                  </span>

                  <div className="admin-botones">

                    {borrandoId === fijo.id ? (

                      <>
                        <button
                          type="button"
                          className="boton-secundario"
                          onClick={() => setBorrandoId(null)}
                        >
                          No
                        </button>

                        <button
                          type="button"
                          className="boton-secundario boton-eliminar-item"
                          disabled={ocupadoId === fijo.id}
                          onClick={() =>
                            ejecutar(fijo.id, async () => {
                              await eliminarGastoFijo(fijo.id);
                              setBorrandoId(null);
                            })
                          }
                        >
                          Sí, que no se repita
                        </button>
                      </>

                    ) : (

                      <MenuAcciones
                        className="boton-secundario boton-menu-fila"
                        etiqueta={
                          ocupadoId === fijo.id ? "…" : <IconoPuntos />
                        }
                        ariaLabel={`Acciones de ${fijo.descripcion}`}
                        opciones={[
                          {
                            texto: "Editar",
                            onClick: () => {
                              setBorrandoId(null);
                              setEditando({
                                id: fijo.id,
                                descripcion: fijo.descripcion,
                                monto: fijo.monto,
                                enUsd: fijo.monto_usd !== null,
                                montoUsd: fijo.monto_usd ?? "",
                                cotizacion: fijo.cotizacion ?? "",
                                dia: fijo.dia,
                              });
                            },
                          },
                          {
                            texto: fijo.activo
                              ? "Pausar"
                              : "Reanudar",
                            disabled: ocupadoId === fijo.id,
                            onClick: () =>
                              ejecutar(fijo.id, () =>
                                actualizarGastoFijo(fijo.id, {
                                  activo: !fijo.activo,
                                })
                              ),
                          },
                          {
                            texto: "Eliminar",
                            peligro: true,
                            onClick: () =>
                              setBorrandoId(fijo.id),
                          },
                        ]}
                      />

                    )}

                  </div>

                </div>

              )}

            </li>

          ))}

        </ul>

      )}

    </section>
  );
};

// Gastos borrados (30 días) y orígenes eliminados, para restaurarlos.
const SeccionPapelera = ({ onCambio, compartida }) => {
  const [papelera, setPapelera] = useState(null);

  const [error, setError] = useState("");

  const [restaurandoId, setRestaurandoId] = useState(null);

  const cargarPapelera = useCallback(async () => {
    try {
      setError("");

      setPapelera(await obtenerPapelera());
    } catch (error) {
      setError(error.message);
    }
  }, []);

  useEffect(() => {
    cargarPapelera();
  }, [cargarPapelera]);

  const restaurar = async (clave, accion) => {
    try {
      setError("");
      setRestaurandoId(clave);

      await accion();

      await cargarPapelera();

      await onCambio();
    } catch (error) {
      setError(error.message);

      await cargarPapelera();
    } finally {
      setRestaurandoId(null);
    }
  };

  const formatearFecha = (fecha) =>
    fecha ? fecha.slice(8, 10) + "/" + fecha.slice(5, 7) + "/" + fecha.slice(0, 4) : "";

  const vacia =
    papelera &&
    papelera.gastos.length === 0 &&
    papelera.origenes.length === 0 &&
    papelera.categorias.length === 0;

  return (
    <section className="admin-card admin-reglas">

      <div className="admin-encabezado">

        <h2>Papelera</h2>

        <p>
          Los gastos que borrás se guardan{" "}
          {papelera?.diasPapelera || 30} días y se pueden
          restaurar. Los orígenes y las categorías eliminados
          conservan sus gastos hasta que los restaurás.
        </p>

      </div>

      {error && <p className="modal-error">{error}</p>}

      {!papelera && !error && (
        <p className="sin-datos">Cargando...</p>
      )}

      {vacia && (
        <p className="sin-datos">La papelera está vacía.</p>
      )}

      {papelera?.origenes.length > 0 && (

        <>
          <h3 className="admin-subtitulo">Orígenes eliminados</h3>

          <ul className="admin-lista">

            {papelera.origenes.map((origen) => (

              <li key={`o${origen.id}`}>

                <div className="admin-fila">

                  <span className="admin-nombre">
                    {origen.nombre}
                  </span>

                  <div className="admin-botones">

                    <button
                      type="button"
                      className="boton-secundario"
                      disabled={restaurandoId === `o${origen.id}`}
                      onClick={() =>
                        restaurar(`o${origen.id}`, () =>
                          restaurarOrigenPapelera(origen.id)
                        )
                      }
                    >
                      Restaurar
                    </button>

                  </div>

                </div>

              </li>

            ))}

          </ul>
        </>

      )}

      {papelera?.categorias.length > 0 && (

        <>
          <h3 className="admin-subtitulo">Categorías eliminadas</h3>

          <ul className="admin-lista">

            {papelera.categorias.map((categoria) => (

              <li key={`c${categoria.id}`}>

                <div className="admin-fila">

                  <span className="admin-nombre">
                    {categoria.nombre}
                  </span>

                  <div className="admin-botones">

                    <button
                      type="button"
                      className="boton-secundario"
                      disabled={restaurandoId === `c${categoria.id}`}
                      onClick={() =>
                        restaurar(`c${categoria.id}`, () =>
                          restaurarCategoriaPapelera(categoria.id)
                        )
                      }
                    >
                      Restaurar
                    </button>

                  </div>

                </div>

              </li>

            ))}

          </ul>
        </>

      )}

      {papelera?.gastos.length > 0 && (

        <>
          <h3 className="admin-subtitulo">Gastos borrados</h3>

          <ul className="admin-lista">

            {papelera.gastos.map((gasto) => (

              <li key={`g${gasto.id}`}>

                <div className="admin-fila">

                  <span className="admin-nombre regla-texto">
                    <b>{gasto.descripcion}</b>
                    {" · "}
                    {formatearMonto(Number(gasto.monto))}
                    {gasto.monto_usd &&
                      ` (US$ ${gasto.monto_usd})`}
                    <small>
                      {[
                        gasto.origen,
                        formatearFecha(gasto.fecha),
                        gasto.cuota_actual &&
                          `Cuota ${gasto.cuota_actual}/${gasto.cuotas_totales}`,
                        compartida &&
                          gasto.eliminado_por_nombre &&
                          `Borrado por ${gasto.eliminado_por_nombre}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </span>

                  <div className="admin-botones">

                    <button
                      type="button"
                      className="boton-secundario"
                      disabled={restaurandoId === `g${gasto.id}`}
                      onClick={() =>
                        restaurar(`g${gasto.id}`, () =>
                          restaurarGastoPapelera(gasto.id)
                        )
                      }
                    >
                      Restaurar
                    </button>

                  </div>

                </div>

              </li>

            ))}

          </ul>
        </>

      )}

    </section>
  );
};

// Tope mensual por categoría. En Mis gastos la barra de la categoría
// avisa al llegar al 80 % y al pasarse. Vacío = sin presupuesto.
const SeccionPresupuestos = ({ categorias, onCambio }) => {
  // borrador por categoría: solo lo que se editó y no se guardó
  const [borradores, setBorradores] = useState({});

  const [guardandoId, setGuardandoId] = useState(null);

  const [error, setError] = useState("");

  const valorActual = (categoria) =>
    categoria.presupuesto === null ||
    categoria.presupuesto === undefined
      ? ""
      : String(categoria.presupuesto);

  const guardar = async (categoria) => {
    try {
      setError("");
      setGuardandoId(categoria.id);

      await guardarPresupuestoCategoria(
        categoria.id,
        Number(borradores[categoria.id]) || null
      );

      setBorradores(({ [categoria.id]: _, ...resto }) => resto);

      await onCambio();
    } catch (error) {
      setError(error.message);
    } finally {
      setGuardandoId(null);
    }
  };

  return (
    <section className="admin-card admin-reglas">

      <div className="admin-encabezado">

        <h2>Presupuesto por categoría</h2>

        <p>
          Poné un tope mensual y la barra de la categoría en Mis
          gastos te avisa cuando llegás al 80 % y cuando te pasás.
          Dejalo vacío para no controlar esa categoría.
        </p>

      </div>

      {error && <p className="modal-error">{error}</p>}

      {categorias.length === 0 ? (

        <p className="sin-datos">
          Primero creá alguna categoría.
        </p>

      ) : (

        <ul className="admin-lista">

          {categorias.map((categoria) => {
            const editado = categoria.id in borradores;

            const valor = editado
              ? borradores[categoria.id]
              : valorActual(categoria);

            return (

              <li key={categoria.id}>

                <div className="admin-fila">

                  <span className="admin-nombre">
                    {categoria.nombre}
                  </span>

                  <div className="admin-botones">

                    <CampoImporte
                      className="campo-input campo-presupuesto"
                      placeholder="Sin presupuesto"
                      aria-label={`Presupuesto mensual de ${categoria.nombre}`}
                      value={valor}
                      onChange={(nuevo) =>
                        setBorradores({
                          ...borradores,
                          [categoria.id]: nuevo,
                        })
                      }
                    />

                    <button
                      type="button"
                      className="boton-secundario"
                      disabled={
                        !editado ||
                        guardandoId === categoria.id
                      }
                      onClick={() => guardar(categoria)}
                    >
                      {guardandoId === categoria.id
                        ? "Guardando..."
                        : "Guardar"}
                    </button>

                  </div>

                </div>

              </li>

            );
          })}

        </ul>

      )}

    </section>
  );
};

// "Si la descripción del banco empieza con ... → nombre y categoría".
// Se aplican al importar resúmenes.
const SeccionReglas = ({ reglas, categorias, onCambio }) => {
  const [editandoId, setEditandoId] = useState(null);

  const [borrandoId, setBorrandoId] = useState(null);

  const [errorBorrar, setErrorBorrar] = useState("");

  const borrar = async (id) => {
    try {
      setErrorBorrar("");

      await eliminarRegla(id);

      setBorrandoId(null);

      await onCambio();
    } catch (error) {
      setErrorBorrar(error.message);
    }
  };

  return (
    <section className="admin-card admin-reglas">

      <div className="admin-encabezado">

        <h2>Reglas de importación</h2>

        <p>
          Cuando importás un resumen, lo que empieza con ese texto se
          carga con el nombre y la categoría que elijas. También las
          podés crear desde la vista previa con “+ regla”.
        </p>

      </div>

      <FormRegla
        inicial={{ patron: "", nombre: "", categoriaId: "" }}
        categorias={categorias}
        textoBoton="+ Agregar"
        onGuardar={async (datos) => {
          await crearRegla(datos);
          await onCambio();
        }}
      />

      {errorBorrar && (
        <p className="modal-error">{errorBorrar}</p>
      )}

      {reglas.length === 0 ? (

        <p className="sin-datos">
          Todavía no hay ninguna.
        </p>

      ) : (

        <ul className="admin-lista">

          {reglas.map((regla) => (

            <li key={regla.id}>

              {editandoId === regla.id ? (

                <FormRegla
                  inicial={{
                    patron: regla.patron,
                    nombre: regla.nombre || "",
                    categoriaId: regla.categoria_id || "",
                  }}
                  categorias={categorias}
                  textoBoton="Guardar"
                  onCancelar={() => setEditandoId(null)}
                  onGuardar={async (datos) => {
                    await actualizarRegla(regla.id, datos);
                    setEditandoId(null);
                    await onCambio();
                  }}
                />

              ) : (

                <div className="admin-fila">

                  <span className="admin-nombre regla-texto">
                    <code>{regla.patron}</code>
                    {" → "}
                    <b>{regla.nombre || "(mismo nombre)"}</b>
                    {regla.categoria && ` · ${regla.categoria}`}
                  </span>

                  <div className="admin-botones">

                    {borrandoId === regla.id ? (

                      <>
                        <button
                          type="button"
                          className="boton-secundario"
                          onClick={() => setBorrandoId(null)}
                        >
                          No
                        </button>

                        <button
                          type="button"
                          className="boton-secundario boton-eliminar-item"
                          onClick={() => borrar(regla.id)}
                        >
                          Sí, borrar
                        </button>
                      </>

                    ) : (

                      <MenuAcciones
                        className="boton-secundario boton-menu-fila"
                        etiqueta={<IconoPuntos />}
                        ariaLabel={`Acciones de la regla ${regla.patron}`}
                        opciones={[
                          {
                            texto: "Editar",
                            onClick: () => {
                              setBorrandoId(null);
                              setEditandoId(regla.id);
                            },
                          },
                          {
                            texto: "Eliminar",
                            peligro: true,
                            onClick: () =>
                              setBorrandoId(regla.id),
                          },
                        ]}
                      />

                    )}

                  </div>

                </div>

              )}

            </li>

          ))}

        </ul>

      )}

    </section>
  );
};

// Familia: quiénes comparten estos gastos. Solo el titular invita
// y saca miembros; un miembro puede salir. Si la persona está en
// varias familias, elige cuál usar.
const SeccionFamilia = ({ familia, onCambio, onCambioFamilia }) => {
  const [email, setEmail] = useState("");

  const [error, setError] = useState("");

  const [ocupado, setOcupado] = useState(false);

  const [confirmarSalir, setConfirmarSalir] =
    useState(false);

  if (!familia) {
    return null;
  }

  const ejecutar = async (accion) => {
    try {
      setOcupado(true);
      setError("");

      await accion();
    } catch (error) {
      setError(error.message);
    } finally {
      setOcupado(false);
    }
  };

  const familias = familia.familias || [];

  const activa = familias.find((f) => f.activa);

  const nombreFamilia = (f) =>
    f.propia ? "Tu cuenta" : `Familia de ${f.titular}`;

  const invitar = (event) => {
    event.preventDefault();

    const limpio = email.trim();

    if (!limpio) {
      setError("Escribí un mail.");
      return;
    }

    ejecutar(async () => {
      await invitarAFamilia(limpio);
      setEmail("");
      await onCambio();
    });
  };

  return (
    <section
      className="admin-card admin-reglas"
      id="familia"
    >

      <div className="admin-encabezado">

        <h2>Familia</h2>

        <p>
          {familia.esTitular
            ? "Invitá a otras personas por mail. Cuando entren con la cuenta de Google de ese mail, van a ver y cargar estos mismos gastos."
            : `Estás usando los gastos de ${
                activa ? nombreFamilia(activa).toLowerCase() : "otra familia"
              }.`}
        </p>

      </div>

      {familias.length > 1 && (
        <ul className="admin-lista">

          {familias.map((f) => (

            <li key={`familia-${f.cuenta_id}`}>

              <div className="admin-fila">

                <span className="admin-nombre">
                  {nombreFamilia(f)}
                  {f.activa ? " · en uso" : ""}
                </span>

                {!f.activa && (
                  <div className="admin-botones">
                    <button
                      type="button"
                      className="boton-secundario"
                      disabled={ocupado}
                      onClick={() =>
                        ejecutar(async () => {
                          await elegirFamilia(f.cuenta_id);
                          onCambioFamilia();
                        })
                      }
                    >
                      Usar
                    </button>
                  </div>
                )}

              </div>

            </li>

          ))}

        </ul>
      )}

      {familia.esTitular && (
        <form
          className="admin-alta"
          onSubmit={invitar}
        >

          <input
            type="email"
            className="campo-input"
            placeholder="mail@gmail.com"
            maxLength={255}
            value={email}
            onChange={(event) =>
              setEmail(event.target.value)
            }
            aria-label="Mail a invitar"
          />

          <button
            type="submit"
            className="boton-agregar"
            disabled={ocupado}
          >
            Invitar
          </button>

        </form>
      )}

      {error && (
        <p className="modal-error">
          {error}
        </p>
      )}

      <ul className="admin-lista">

        {familia.miembros.map((miembro) => (

          <li key={miembro.id}>

            <div className="admin-fila">

              <span className="admin-nombre">
                {miembro.nombre || miembro.email}
                {miembro.titular ? " · titular" : ""}
                {miembro.id === familia.yo ? " (vos)" : ""}
              </span>

              {familia.esTitular && !miembro.titular && (
                <div className="admin-botones">
                  <button
                    type="button"
                    className="boton-secundario boton-eliminar-item"
                    disabled={ocupado}
                    onClick={() =>
                      ejecutar(async () => {
                        await quitarMiembroFamilia(
                          miembro.id
                        );
                        await onCambio();
                      })
                    }
                  >
                    Quitar
                  </button>
                </div>
              )}

            </div>

          </li>

        ))}

        {(familia.invitaciones || []).map((invitacion) => (

          <li key={`inv-${invitacion.id}`}>

            <div className="admin-fila">

              <span className="admin-nombre">
                {invitacion.email} · invitación pendiente
              </span>

              <div className="admin-botones">
                <button
                  type="button"
                  className="boton-secundario boton-eliminar-item"
                  disabled={ocupado}
                  onClick={() =>
                    ejecutar(async () => {
                      await cancelarInvitacionFamilia(
                        invitacion.id
                      );
                      await onCambio();
                    })
                  }
                >
                  Cancelar
                </button>
              </div>

            </div>

          </li>

        ))}

      </ul>

      {!familia.esTitular && (
        <div className="admin-botones">
          {confirmarSalir ? (
            <>
              <button
                type="button"
                className="boton-secundario boton-eliminar-item"
                disabled={ocupado}
                onClick={() =>
                  ejecutar(async () => {
                    await salirDeFamilia();
                    onCambioFamilia();
                  })
                }
              >
                Sí, salir
              </button>
              <button
                type="button"
                className="boton-secundario"
                disabled={ocupado}
                onClick={() => setConfirmarSalir(false)}
              >
                No
              </button>
            </>
          ) : (
            <button
              type="button"
              className="boton-secundario"
              onClick={() => setConfirmarSalir(true)}
            >
              Salir de la familia
            </button>
          )}
        </div>
      )}

    </section>
  );
};

const Administrar = () => {
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();

  const [origenes, setOrigenes] = useState([]);

  const [categorias, setCategorias] =
    useState([]);

  const [reglas, setReglas] = useState([]);

  const [fijos, setFijos] = useState([]);

  const [familia, setFamilia] = useState(null);

  const [cargando, setCargando] = useState(true);

  const [error, setError] = useState("");

  // { tipo: "origen" | "categoria", item }
  const [aEliminar, setAEliminar] =
    useState(null);

  const [eliminando, setEliminando] =
    useState(false);

  const [errorEliminar, setErrorEliminar] =
    useState("");

  const cargar = useCallback(async () => {
    try {
      setError("");

      const [
        listaOrigenes,
        listaCategorias,
        listaReglas,
        listaFijos,
        datosFamilia,
      ] = await Promise.all([
        obtenerOrigenes(),
        obtenerCategorias(),
        // si el servidor aún no los tiene, no se rompe la página
        obtenerReglas().catch(() => []),
        obtenerGastosFijos().catch(() => []),
        obtenerFamilia().catch(() => null),
      ]);

      setFamilia(datosFamilia);

      setReglas(listaReglas);

      setFijos(listaFijos);

      setOrigenes(ordenarPorNombre(listaOrigenes));

      setCategorias(
        ordenarPorNombre(listaCategorias)
      );
    } catch (error) {
      setError(error.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const volver = () => {
    const anio = searchParams.get("anio");

    const mes = searchParams.get("mes");

    navigate(
      anio && mes
        ? `/?anio=${anio}&mes=${mes}`
        : "/"
    );
  };

  const confirmarEliminacion = async () => {
    try {
      setEliminando(true);
      setErrorEliminar("");

      if (aEliminar.tipo === "origen") {
        await eliminarOrigen(aEliminar.item.id);
      } else {
        await eliminarCategoria(
          aEliminar.item.id
        );
      }

      setAEliminar(null);

      await cargar();
    } catch (error) {
      setErrorEliminar(error.message);
    } finally {
      setEliminando(false);
    }
  };

  if (cargando) {
    return (
      <p className="mensaje">
        Cargando...
      </p>
    );
  }

  return (
    <main className="admin-page">

      <button
        type="button"
        className="boton-volver"
        onClick={volver}
      >
        ← Mis gastos
      </button>

      <header className="admin-header">

        <h1>Orígenes, categorías, reglas y familia</h1>

      </header>

      {error && (
        <p className="mensaje error">
          {error}
        </p>
      )}

      <div className="admin-grilla">

        <ListaEditable
          titulo="Orígenes"
          descripcion="Bancos, tarjetas o efectivo desde donde salen tus gastos. Tildá “Tarjeta” en los que sean tarjetas para ver en el inicio cómo variaron contra el mes anterior."
          placeholder="Ej: Tarjeta Visa"
          items={origenes}
          tilde={{
            etiqueta: "Tarjeta",
            campo: "esTarjeta",
            ayuda:
              "Sus gastos se comparan con los del mes anterior en el inicio",
            onCambiar: async (item, marcado) => {
              await actualizarOrigen(item.id, {
                esTarjeta: marcado,
              });
              await cargar();
            },
          }}
          onCrear={async (nombre, esTarjeta) => {
            await crearOrigen(nombre, esTarjeta);
            await cargar();
          }}
          onRenombrar={async (id, nombre) => {
            await actualizarOrigen(id, nombre);
            await cargar();
          }}
          onPedirEliminar={(item) => {
            setErrorEliminar("");
            setAEliminar({
              tipo: "origen",
              item,
            });
          }}
        />

        <ListaEditable
          titulo="Categorías"
          descripcion="Sirven para ver en qué se va la plata."
          placeholder="Ej: Supermercado"
          items={categorias}
          onCrear={async (nombre) => {
            await crearCategoria(nombre);
            await cargar();
          }}
          onRenombrar={async (id, nombre) => {
            await actualizarCategoria(id, nombre);
            await cargar();
          }}
          onPedirEliminar={(item) => {
            setErrorEliminar("");
            setAEliminar({
              tipo: "categoria",
              item,
            });
          }}
        />

      </div>

      <SeccionFijos
        fijos={fijos}
        onCambio={cargar}
      />

      <SeccionPresupuestos
        categorias={categorias}
        onCambio={cargar}
      />

      <SeccionReglas
        reglas={reglas}
        categorias={categorias}
        onCambio={cargar}
      />

      <SeccionPapelera
        onCambio={cargar}
        compartida={(familia?.miembros?.length || 0) > 1}
      />

      <SeccionFamilia
        familia={familia}
        onCambio={cargar}
        onCambioFamilia={() =>
          navigate("/", { replace: true })
        }
      />


      {aEliminar && (

        <div className="modal-overlay">

          <div
            className="modal"
            role="alertdialog"
            aria-labelledby="tituloEliminar"
          >

            <div className="modal-header">

              <div>

                <span className="modal-label">
                  {aEliminar.tipo === "origen"
                    ? "Eliminar origen"
                    : "Eliminar categoría"}
                </span>

                <h2 id="tituloEliminar">
                  ¿Eliminar “{aEliminar.item.nombre}”?
                </h2>

              </div>

            </div>

            <p className="modal-ayuda">
              {aEliminar.tipo === "origen"
                ? "Sus gastos quedan guardados pero dejan de sumar en los totales y en el resumen. Si más adelante creás un origen con el mismo nombre, se recupera con sus gastos."
                : "Los gastos quedan guardados y siguen apareciendo con su nombre en el gráfico. Ya no vas a poder elegirla en gastos nuevos. Si más adelante creás una categoría con el mismo nombre, se recupera."}
            </p>

            {errorEliminar && (
              <p className="modal-error">
                {errorEliminar}
              </p>
            )}

            <div className="modal-acciones">

              <button
                type="button"
                className="boton-cancelar"
                onClick={() => setAEliminar(null)}
                disabled={eliminando}
              >
                Cancelar
              </button>

              <button
                type="button"
                className="boton-guardar boton-peligro"
                onClick={confirmarEliminacion}
                disabled={eliminando}
              >
                {eliminando
                  ? "Eliminando..."
                  : "Eliminar"}
              </button>

            </div>

          </div>

        </div>

      )}

    </main>
  );
};

export default Administrar;
