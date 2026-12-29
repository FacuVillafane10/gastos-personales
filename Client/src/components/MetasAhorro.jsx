import { useState } from "react";

import {
  actualizarMetaAhorro,
  crearMetaAhorro,
  eliminarMetaAhorro,
} from "../services/api";

import { formatearMonto } from "../utils/moneda";

import {
  armarMesObjetivo,
  nombreMes,
  partesMesObjetivo,
  textoMesObjetivo,
  textosMeta,
} from "../utils/metas";

import CampoImporte from "./CampoImporte";

const MESES = Array.from({ length: 12 }, (_, indice) => indice + 1);

// Años para el mes objetivo: este y los 10 siguientes (más el de la
// meta, si es anterior).
const aniosPosibles = (anioMeta) => {
  const actual = new Date().getFullYear();

  const anios = Array.from({ length: 11 }, (_, indice) => actual + indice);

  const propio = Number(anioMeta);

  return propio && !anios.includes(propio)
    ? [propio, ...anios]
    : anios;
};

const formularioVacio = {
  nombre: "",
  moneda: "ARS",
  montoObjetivo: "",
  montoInicial: "",
  anio: "",
  mes: "",
};

const formularioDeMeta = (meta) => ({
  nombre: meta.nombre,
  moneda: meta.moneda,
  montoObjetivo: meta.montoObjetivo,
  montoInicial: meta.montoInicial || "",
  ...partesMesObjetivo(meta.fechaObjetivo),
});


// Alta y edición de una meta (modal).
const FormularioMeta = ({ meta, onGuardada, onCancelar }) => {
  const [datos, setDatos] = useState(
    meta ? formularioDeMeta(meta) : formularioVacio
  );

  const [guardando, setGuardando] = useState(false);

  const [error, setError] = useState("");

  // Con movimientos asignados la moneda no se puede cambiar
  const monedaFija = Boolean(meta && meta.movimientos > 0);

  const cambiar = (campo, valor) => {
    setDatos((actuales) => ({ ...actuales, [campo]: valor }));
    setError("");
  };

  const guardar = async (event) => {
    event.preventDefault();

    if (!datos.nombre.trim()) {
      setError("Poné un nombre para la meta");

      return;
    }

    if (!(Number(datos.montoObjetivo) > 0)) {
      setError("Poné cuánto querés juntar");

      return;
    }

    if (Boolean(datos.anio) !== Boolean(datos.mes)) {
      setError("Elegí el mes y el año, o dejá los dos sin fecha");

      return;
    }

    const payload = {
      nombre: datos.nombre,
      moneda: datos.moneda,
      montoObjetivo: Number(datos.montoObjetivo),
      montoInicial: datos.montoInicial === "" ? 0 : Number(datos.montoInicial),
      fechaObjetivo: armarMesObjetivo(datos.anio, datos.mes),
    };

    try {
      setGuardando(true);

      if (meta) {
        await actualizarMetaAhorro(meta.id, payload);
      } else {
        await crearMetaAhorro(payload);
      }

      await onGuardada();
    } catch (error) {
      setError(error.message);
      setGuardando(false);
    }
  };

  return (
    <div className="modal-overlay">

      <form
        className="modal form-meta"
        role="dialog"
        aria-labelledby="tituloFormularioMeta"
        onSubmit={guardar}
      >

        <div className="modal-header">

          <div>
            <span className="modal-label">Metas de ahorro</span>

            <h2 id="tituloFormularioMeta">
              {meta ? "Editar meta" : "Nueva meta"}
            </h2>
          </div>

          <button
            type="button"
            className="modal-cerrar"
            onClick={onCancelar}
            aria-label="Cerrar"
          >
            ×
          </button>

        </div>

        <label className="campo-label">
          Nombre
          <input
            className="campo-input"
            type="text"
            maxLength={100}
            value={datos.nombre}
            placeholder="Ej: Vacaciones"
            onChange={(event) => cambiar("nombre", event.target.value)}
            autoFocus
          />
        </label>

        <div className="form-meta-fila">

          <label className="campo-label">
            Moneda
            <select
              className="campo-input"
              value={datos.moneda}
              disabled={monedaFija}
              title={
                monedaFija
                  ? "Tiene movimientos asignados en esta moneda"
                  : undefined
              }
              onChange={(event) => cambiar("moneda", event.target.value)}
            >
              <option value="ARS">Pesos</option>
              <option value="USD">Dólares</option>
            </select>
          </label>

          <label className="campo-label">
            Objetivo
            <CampoImporte
              className="campo-input"
              value={datos.montoObjetivo}
              placeholder={datos.moneda === "USD" ? "US$" : "$"}
              onChange={(valor) => cambiar("montoObjetivo", valor)}
            />
          </label>

        </div>

        <div className="form-meta-fila">

          <label className="campo-label">
            Para
            <select
              className="campo-input"
              value={datos.mes}
              onChange={(event) => cambiar("mes", event.target.value)}
            >
              <option value="">Sin fecha</option>
              {MESES.map((mes) => (
                <option key={mes} value={String(mes)}>
                  {nombreMes(mes)}
                </option>
              ))}
            </select>
          </label>

          <label className="campo-label">
            Año
            <select
              className="campo-input"
              value={datos.anio}
              onChange={(event) => cambiar("anio", event.target.value)}
            >
              <option value="">—</option>
              {aniosPosibles(datos.anio).map((anio) => (
                <option key={anio} value={String(anio)}>
                  {anio}
                </option>
              ))}
            </select>
          </label>

        </div>

        <label className="campo-label">
          Ya tengo ahorrado (opcional)
          <CampoImporte
            className="campo-input"
            value={datos.montoInicial}
            placeholder="0"
            onChange={(valor) => cambiar("montoInicial", valor)}
          />
        </label>

        <p className="modal-ayuda">
          Lo que ya tenías para esta meta, sin contar los movimientos
          que le asignes en la grilla.
        </p>

        {error && <p className="modal-error">{error}</p>}

        <div className="modal-acciones">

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
            {guardando ? "Guardando..." : "Guardar meta"}
          </button>

        </div>

      </form>

    </div>
  );
};


// Confirmación antes de borrar.
const ConfirmarBorrado = ({ meta, onBorrada, onCancelar }) => {
  const [borrando, setBorrando] = useState(false);

  const [error, setError] = useState("");

  const borrar = async () => {
    try {
      setBorrando(true);

      await eliminarMetaAhorro(meta.id);

      await onBorrada();
    } catch (error) {
      setError(error.message);
      setBorrando(false);
    }
  };

  return (
    <div className="modal-overlay">

      <div
        className="modal"
        role="alertdialog"
        aria-labelledby="tituloBorrarMeta"
      >

        <div className="modal-header">
          <div>
            <span className="modal-label">Metas de ahorro</span>

            <h2 id="tituloBorrarMeta">
              ¿Borrar la meta {meta.nombre}?
            </h2>
          </div>
        </div>

        <p className="modal-ayuda">
          {meta.movimientos > 0
            ? "Los movimientos que tenía asignados quedan en Ahorros, sin meta."
            : "No tiene movimientos asignados."}
        </p>

        {error && <p className="modal-error">{error}</p>}

        <div className="modal-acciones">

          <button
            type="button"
            className="boton-cancelar"
            onClick={onCancelar}
            disabled={borrando}
          >
            Cancelar
          </button>

          <button
            type="button"
            className="boton-peligro"
            onClick={borrar}
            disabled={borrando}
          >
            {borrando ? "Borrando..." : "Borrar meta"}
          </button>

        </div>

      </div>

    </div>
  );
};


// Tarjeta de una meta: barra de avance y cuánto guardar por mes.
const TarjetaMeta = ({ meta, onEditar, onBorrar }) => {
  const formatear = (monto) => formatearMonto(monto, meta.moneda);

  const { principal, secundaria } = textosMeta(meta, formatear);

  const cumplida = meta.estado === "cumplida";

  return (
    <li
      className={[
        "meta-card",
        cumplida ? "meta-cumplida" : "",
        meta.estado === "vencida" ? "meta-vencida" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >

      <div className="meta-encabezado">

        <div className="meta-titulo">
          <h3>{meta.nombre}</h3>

          <span className="meta-detalle">
            {meta.moneda === "USD" ? "Dólares" : "Pesos"}
            {meta.fechaObjetivo &&
              ` · para ${textoMesObjetivo(meta.fechaObjetivo)}`}
          </span>
        </div>

        <div className="meta-acciones">
          <button
            type="button"
            className="boton-meta"
            onClick={() => onEditar(meta)}
          >
            Editar
          </button>

          <button
            type="button"
            className="boton-eliminar"
            onClick={() => onBorrar(meta)}
            title="Borrar meta"
            aria-label={`Borrar meta ${meta.nombre}`}
          >
            ×
          </button>
        </div>

      </div>

      <div
        className="meta-barra"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(meta.porcentaje)}
        aria-label={`Avance de ${meta.nombre}`}
      >
        <span style={{ width: `${meta.porcentaje}%` }} />
      </div>

      <p className="meta-montos">
        <strong>{formatear(meta.avance)}</strong> de{" "}
        {formatear(meta.montoObjetivo)}
        <span className="meta-porcentaje">
          {" "}· {Math.floor(meta.porcentaje)}%
        </span>
      </p>

      <p className="meta-principal">{principal}</p>

      {secundaria && (
        <p className="meta-secundaria">{secundaria}</p>
      )}

    </li>
  );
};


// Sección "Metas" de Ahorros. onCambio vuelve a pedir las metas.
const MetasAhorro = ({ metas, onCambio }) => {
  // null = cerrado; {} = nueva; meta = edición
  const [editando, setEditando] = useState(null);

  const [borrando, setBorrando] = useState(null);

  const cerrarYRecargar = async () => {
    await onCambio();

    setEditando(null);
    setBorrando(null);
  };

  return (
    <section className="metas-ahorro" aria-label="Metas de ahorro">

      <div className="grilla-header">

        <h2>Metas</h2>

        <button
          type="button"
          className="boton-secundario"
          onClick={() => setEditando({})}
        >
          + Nueva meta
        </button>

      </div>

      {metas.length === 0 ? (

        <p className="metas-vacio">
          Poné un objetivo, por ejemplo "Vacaciones, $ 2.000.000 para
          julio", y fijate cuánto guardar por mes para llegar.
        </p>

      ) : (

        <>
          <ul className="metas-lista">
            {metas.map((meta) => (
              <TarjetaMeta
                key={meta.id}
                meta={meta}
                onEditar={setEditando}
                onBorrar={setBorrando}
              />
            ))}
          </ul>

          <p className="metas-ayuda">
            Para que un depósito, retiro o compra de dólares cuente para
            una meta, elegila en la columna Meta de la grilla.
          </p>
        </>

      )}

      {editando && (
        <FormularioMeta
          meta={editando.id ? editando : null}
          onGuardada={cerrarYRecargar}
          onCancelar={() => setEditando(null)}
        />
      )}

      {borrando && (
        <ConfirmarBorrado
          meta={borrando}
          onBorrada={cerrarYRecargar}
          onCancelar={() => setBorrando(null)}
        />
      )}

    </section>
  );
};

export default MetasAhorro;
