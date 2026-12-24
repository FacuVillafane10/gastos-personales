import {
  useEffect,
  useState,
} from "react";
import { flushSync } from "react-dom";
import "../styles/movimientos.css";
import {
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router";

import {
  cargarCuotasSiguientes,
  crearCategoria,
  guardarCambiosGastos,
  obtenerCategoriasGuardadas,
  obtenerGastosMensuales,
  obtenerOrigen,
  obtenerVencimiento,
  obtenerCategoriasSugeridas,
  obtenerCotizacionSugerida,
  obtenerCotizacionesReferencia,
  obtenerFamiliaGuardada,
} from "../services/api";
import { calcularPesos } from "../utils/moneda";

import {
  emparejarCopias,
  generarCopias,
} from "../utils/copiarGastos";

import {
  obtenerFechaSugerida,
  textoDiasHasta,
  vencimientoUrgente,
} from "../utils/fechas";
import BarraReparto from "../components/BarraReparto";
import MontoAnimado from "../components/MontoAnimado";

import ConfirmarSalida from "../components/ConfirmarSalida";
import CampoImporte from "../components/CampoImporte";
import ImportarResumen from "../components/ImportarResumen";
import ElegirGastos from "../components/ElegirGastos";
import MenuAcciones from "../components/MenuAcciones";
import {
  descargarExcel,
  filasDeGastos,
  nombreArchivoExcel,
} from "../utils/exportarExcel";
import { useAvisoAlCerrar } from "../hooks/useAvisoAlCerrar";

const nombresMeses = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const formatearDinero = (valor) => {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(valor);
};

// Lo que se manda al servidor de un gasto en dólares (el importe en
// pesos lo calcula el servidor con USD × cotización).
const datosDolar = (gasto) =>
  gasto.enUsd
    ? {
        montoUsd: Number(gasto.montoUsd) || "",
        cotizacion: Number(gasto.cotizacion) || "",
      }
    : { montoUsd: null, cotizacion: null };

// "Cargó Ana · Editó Beto el 18/12" (solo si hay datos de quién fue)
const textoAutoria = (gasto) => {
  if (!gasto.creadoPor && !gasto.actualizadoPor) return "";

  const fecha = gasto.actualizadoEn
    ? new Date(gasto.actualizadoEn).toLocaleDateString("es-AR", {
        day: "2-digit",
        month: "2-digit",
      })
    : "";

  return [
    gasto.creadoPor && `Cargó ${gasto.creadoPor}`,
    gasto.actualizadoPor &&
      `Editó ${gasto.actualizadoPor}${fecha ? ` el ${fecha}` : ""}`,
  ]
    .filter(Boolean)
    .join(" · ");
};

const formatearDolares = (valor) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "USD",
    currencyDisplay: "code",
    maximumFractionDigits: 2,
  }).format(Number(valor) || 0);

const formatearImporte = (valor) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 2,
  }).format(Number(valor) || 0);

// "2026-11-04" → "04/11"
const fechaCorta = (fecha) =>
  fecha
    ? `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`
    : "";

// Una compra en cuotas está finalizada cuando la cuota actual
// es igual al total (por ejemplo 3/3).
const cuotasTerminadas = (gasto) => {
  const actual = Number(gasto.cuotaActual);

  const total = Number(gasto.cuotasTotales);

  return (
    Number.isInteger(actual) &&
    Number.isInteger(total) &&
    total > 0 &&
    actual === total
  );
};

// Línea agrupada de Naranja X (cuotas 2/3 y 3/3 del Plan Z): no
// genera cuotas siguientes (ya salen de cada compra).
const esLineaZeta = (descripcion) =>
  /^ZETA\s+[A-Z]{3}\/\d{2}$/i.test(String(descripcion || "").trim());

const Movimientos = () => {
  const { id } = useParams();

  const [searchParams] = useSearchParams();

  const navigate = useNavigate();

  const fechaActual = new Date();

  const anio =
    Number(searchParams.get("anio")) ||
    fechaActual.getFullYear();

  const mes =
    Number(searchParams.get("mes")) ||
    fechaActual.getMonth() + 1;

  // ============================
  // ESTADOS
  // ============================

  const [origen, setOrigen] =
    useState(null);

  const [gastos, setGastos] =
    useState([]);

  const [eliminados, setEliminados] =
    useState([]);

  const [categorias, setCategorias] =
    useState([]);

  // Vencimiento del resumen del mes ("AAAA-MM-DD" o "") y el guardado,
  // para saber si cambió.
  // Buscador y filtros (solo cambian lo que se ve)
  const [busqueda, setBusqueda] =
    useState("");

  const [soloSinPagar, setSoloSinPagar] =
    useState(false);

  const [soloCuotas, setSoloCuotas] =
    useState(false);

  // "" = todas, "sin" = sin categoría, o el id
  const [filtroCategoria, setFiltroCategoria] =
    useState("");

  const hayFiltros =
    busqueda.trim() !== "" ||
    soloSinPagar ||
    soloCuotas ||
    filtroCategoria !== "";

  const limpiarFiltros = () => {
    setBusqueda("");
    setSoloSinPagar(false);
    setSoloCuotas(false);
    setFiltroCategoria("");
  };

  // Las filas nuevas siempre se ven, para no perderlas al cargar.
  const pasaFiltros = (gasto) => {
    if (gasto.esNuevo) return true;

    const texto = busqueda.trim().toLowerCase();

    if (
      texto &&
      !`${gasto.descripcion || ""} ${gasto.observaciones || ""}`
        .toLowerCase()
        .includes(texto)
    ) {
      return false;
    }

    if (soloSinPagar && gasto.pagado) return false;

    if (
      soloCuotas &&
      !(
        Number(gasto.cuotaActual) > 0 &&
        Number(gasto.cuotasTotales) > 0
      )
    ) {
      return false;
    }

    if (
      filtroCategoria === "sin" &&
      gasto.categoriaId
    ) {
      return false;
    }

    if (
      filtroCategoria &&
      filtroCategoria !== "sin" &&
      Number(gasto.categoriaId) !==
        Number(filtroCategoria)
    ) {
      return false;
    }

    return true;
  };

  // En el celular cada gasto se ve en una línea; estas son las filas
  // desplegadas para editar.
  const [filasAbiertas, setFilasAbiertas] =
    useState(() => new Set());

  const abrirFila = (gastoId) =>
    setFilasAbiertas((actuales) =>
      new Set(actuales).add(gastoId)
    );

  const plegarFila = (gastoId) =>
    setFilasAbiertas((actuales) => {
      const nuevas = new Set(actuales);

      nuevas.delete(gastoId);

      return nuevas;
    });

  // Se ve compacta salvo que esté abierta o sea una fila nueva vacía.
  const filaCompacta = (gasto) =>
    !filasAbiertas.has(gasto.id) &&
    String(gasto.descripcion || "").trim() !== "";

  // Última categoría usada para cada descripción ("super mami": 3)
  const [sugeridas, setSugeridas] =
    useState({});

  const [vencimiento, setVencimiento] =
    useState("");

  const [
    vencimientoGuardado,
    setVencimientoGuardado,
  ] = useState("");

  const [cargando, setCargando] =
    useState(true);

  const [guardando, setGuardando] =
    useState(false);

  const [error, setError] =
    useState("");

  const [mensaje, setMensaje] =
    useState("");

  // ============================
  // MODAL CATEGORÍA
  // ============================

  const [modalCategoria, setModalCategoria] =
    useState(false);

  const [nuevaCategoria, setNuevaCategoria] =
    useState("");

  const [errorCategoria, setErrorCategoria] =
    useState("");

  const [
    guardandoCategoria,
    setGuardandoCategoria,
  ] = useState(false);

  // ============================
  // MODAL COPIAR DE OTRO MES
  // ============================

  const mesAnterior =
    mes === 1 ? 12 : mes - 1;

  const anioMesAnterior =
    mes === 1 ? anio - 1 : anio;

  const [modalCopia, setModalCopia] =
    useState(false);

  const [mesOrigen, setMesOrigen] =
    useState(mesAnterior);

  const [anioOrigen, setAnioOrigen] =
    useState(anioMesAnterior);

  const [errorCopia, setErrorCopia] =
    useState("");

  const [copiando, setCopiando] =
    useState(false);

  // "elegir" (mes) o "revisar" (qué gastos traer)
  const [pasoCopia, setPasoCopia] =
    useState("elegir");

  // Copias emparejadas con lo del mes ({ copia, existente, yaEsta })
  const [paresCopia, setParesCopia] =
    useState([]);

  // Índices de paresCopia que se van a traer
  const [elegidasCopia, setElegidasCopia] =
    useState(() => new Set());

  const [
    cuotasFinalizadasCopia,
    setCuotasFinalizadasCopia,
  ] = useState(0);

  // ============================
  // CARGAR DATOS
  // ============================

  // Última cotización usada en un gasto en dólares
  const [cotizacionSugerida, setCotizacionSugerida] =
    useState("");

  // Oficial, MEP y tarjeta (si el servicio externo no responde, queda
  // vacío y se carga la cotización a mano)
  const [referencias, setReferencias] = useState([]);

  // Si la cuenta la comparten varias personas, cada gasto muestra
  // quién lo cargó y quién lo editó
  const [cuentaCompartida, setCuentaCompartida] = useState(false);

  const cargarDatos = async () => {
    try {
      setCargando(true);
      setError("");

      const [
        origenData,
        gastosData,
        categoriasData,
        vencimientoData,
        sugeridasData,
        cotizacionData,
      ] = await Promise.all([
        obtenerOrigen(id),

        obtenerGastosMensuales(
          id,
          anio,
          mes
        ),

        obtenerCategoriasGuardadas(),

        // Si el servidor todavía no tiene la ruta, no se rompe la carga
        obtenerVencimiento(
          id,
          anio,
          mes
        ).catch(() => null),

        obtenerCategoriasSugeridas().catch(
          () => ({})
        ),

        obtenerCotizacionSugerida().catch(() => null),
      ]);

      obtenerFamiliaGuardada()
        .then((datos) =>
          setCuentaCompartida(
            (datos?.miembros?.length || 0) > 1
          )
        )
        .catch(() => setCuentaCompartida(false));

      obtenerCotizacionesReferencia()
        .then((datos) =>
          setReferencias(datos?.referencias || [])
        )
        .catch(() => setReferencias([]));

      setSugeridas(sugeridasData || {});

      setCotizacionSugerida(
        Number(cotizacionData?.cotizacion) || ""
      );

      setFilasAbiertas(new Set());

      setVencimiento(vencimientoData || "");

      setVencimientoGuardado(
        vencimientoData || ""
      );

      setOrigen(origenData);

      setCategorias(categoriasData);

      setGastos(
        gastosData.map((gasto) => ({
          ...gasto,

          fecha: String(
            gasto.fecha
          ).slice(0, 10),

          monto: Number(
            gasto.monto
          ),

          categoriaId:
            gasto.categoria_id,

          cuotaActual:
            gasto.cuota_actual ?? "",

          cuotasTotales:
            gasto.cuotas_totales ?? "",

          pagado: gasto.pagado === true,

          creadoPor: gasto.creado_por_nombre || "",

          actualizadoPor: gasto.actualizado_por_nombre || "",

          actualizadoEn: gasto.actualizado_en || null,

          enUsd: gasto.monto_usd != null,

          montoUsd:
            gasto.monto_usd != null
              ? Number(gasto.monto_usd)
              : "",

          cotizacion:
            gasto.cotizacion != null
              ? Number(gasto.cotizacion)
              : "",

          gastoFijoId:
            gasto.gasto_fijo_id || null,

          fijo: Boolean(
            gasto.gasto_fijo_id
          ),

          esNuevo: false,

          modificado: false,
        }))
      );

      setEliminados([]);
    } catch (error) {
      setError(error.message);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, [id, anio, mes]);

  // ============================
  // AGREGAR FILAS COPIADAS O IMPORTADAS
  // ============================

  // Agrega a la grilla, sin guardar, las copias elegidas (pares de
  // emparejarCopias). Si la copia tiene pareja, pisa a ese gasto; si
  // no, se agrega como fila nueva. Las cuotas que ya están en el mes
  // no se tocan. Devuelve el detalle de nuevos/actualizados para el
  // mensaje.
  const incorporarFilas = (pares) => {
    const filas = [...gastos];

    let actualizados = 0;

    let agregados = 0;

    for (const {
      copia,
      existente,
      yaEsta,
    } of pares) {
      if (yaEsta) continue;

      if (!existente) {
        filas.push({
          id: crypto.randomUUID(),
          ...copia,
          esNuevo: true,
          modificado: true,
        });

        agregados++;

        continue;
      }

      const indice = filas.findIndex(
        (fila) => fila.id === existente.id
      );

      filas[indice] = {
        ...existente,
        ...copia,
        modificado: true,
      };

      actualizados++;
    }

    setGastos(filas);

    setError("");

    return actualizados > 0
      ? ` (${agregados} nuevo${
          agregados === 1 ? "" : "s"
        } y ${actualizados} actualizado${
          actualizados === 1 ? "" : "s"
        })`
      : "";
  };

  // ============================
  // IMPORTAR RESUMEN PDF
  // ============================

  const [modalImportar, setModalImportar] =
    useState(false);

  // El resumen reemplaza los gastos del mes que coinciden con un
  // movimiento marcado (y los que se eligieron para borrar): se quitan
  // de la grilla (los guardados se eliminan al guardar) y se agregan
  // los del PDF como filas nuevas. El resto se conserva.
  const handleImportarResumen = (
    nuevos,
    idsABorrar,
    vencimientoResumen
  ) => {
    const borrar = new Set(idsABorrar);

    if (vencimientoResumen) {
      setVencimiento(
        [
          vencimientoResumen.anio,
          String(vencimientoResumen.mes).padStart(2, "0"),
          String(vencimientoResumen.dia).padStart(2, "0"),
        ].join("-")
      );
    }

    setEliminados((eliminadosActuales) => [
      ...eliminadosActuales,
      ...gastos
        .filter(
          (gasto) =>
            borrar.has(gasto.id) && !gasto.esNuevo
        )
        .map((gasto) => gasto.id),
    ]);

    setGastos((gastosActuales) => [
      ...gastosActuales.filter(
        (gasto) => !borrar.has(gasto.id)
      ),
      ...nuevos.map((gasto) => ({
        id: crypto.randomUUID(),
        ...gasto,
        esNuevo: true,
        modificado: true,
      })),
    ]);

    setError("");

    setMensaje(
      `Se importaron ${nuevos.length} gasto${
        nuevos.length === 1 ? "" : "s"
      } del resumen${
        borrar.size > 0
          ? ` (reemplazan o borran ${borrar.size} de los que estaban cargados; el resto se conserva)`
          : ""
      }. Revisalos y tocá "Guardar cambios".`
    );

    setModalImportar(false);
  };

  // ============================
  // CARGAR CUOTAS SIGUIENTES
  // ============================

  const [cargandoCuotas, setCargandoCuotas] =
    useState(false);

  const [modalCuotas, setModalCuotas] =
    useState(false);

  // Gastos en cuotas elegidos (ids)
  const [elegidosCuotas, setElegidosCuotas] =
    useState(() => new Set());

  // "una" (solo la próxima), "varias" (las próximas N) o "todas"
  const [modoCuotas, setModoCuotas] =
    useState("todas");

  const [cantidadCuotas, setCantidadCuotas] =
    useState(2);

  const [errorCuotas, setErrorCuotas] =
    useState("");

  // Gastos guardados del mes a los que les faltan cuotas.
  const gastosConCuotasPendientes = gastos.filter(
    (gasto) =>
      !gasto.esNuevo &&
      Number(gasto.cuotaActual) > 0 &&
      Number(gasto.cuotaActual) <
        Number(gasto.cuotasTotales) &&
      !esLineaZeta(gasto.descripcion)
  );

  const handleCuotasSiguientes = () => {
    if (hayCambios) {
      setMensaje("");
      setError(
        "Guardá o descartá los cambios antes de cargar las cuotas siguientes."
      );

      return;
    }

    if (gastosConCuotasPendientes.length === 0) {
      setError("");
      setMensaje(
        "Este mes no hay gastos con cuotas pendientes."
      );

      return;
    }

    setElegidosCuotas(
      new Set(
        gastosConCuotasPendientes.map(
          (gasto) => gasto.id
        )
      )
    );
    setModoCuotas("todas");
    setCantidadCuotas(2);
    setErrorCuotas("");
    setModalCuotas(true);
  };

  const cerrarModalCuotas = () => {
    if (cargandoCuotas) return;

    setModalCuotas(false);
    setErrorCuotas("");
  };

  const confirmarCuotasSiguientes = async (event) => {
    event.preventDefault();

    const ids = gastosConCuotasPendientes
      .map((gasto) => gasto.id)
      .filter((gastoId) => elegidosCuotas.has(gastoId));

    if (ids.length === 0) {
      setErrorCuotas("Elegí al menos un gasto en cuotas.");

      return;
    }

    let cantidad = null;

    if (modoCuotas === "una") cantidad = 1;

    if (modoCuotas === "varias") {
      cantidad = Number(cantidadCuotas);

      if (!Number.isInteger(cantidad) || cantidad < 1) {
        setErrorCuotas(
          "Indicá cuántas cuotas siguientes cargar."
        );

        return;
      }
    }

    try {
      setCargandoCuotas(true);
      setErrorCuotas("");
      setError("");
      setMensaje("");

      const resultado =
        await cargarCuotasSiguientes(
          id,
          anio,
          mes,
          { ids, cantidad }
        );

      setModalCuotas(false);

      if (resultado.gastosEnCuotas === 0) {
        setMensaje(
          "Este mes no hay gastos con cuotas pendientes."
        );
      } else if (resultado.cuotasFuturas === 0) {
        setMensaje(
          "Las cuotas siguientes ya estaban cargadas."
        );
      } else {
        setMensaje(
          `Se cargaron ${resultado.cuotasFuturas} cuota${
            resultado.cuotasFuturas === 1 ? "" : "s"
          } en los meses siguientes.`
        );
      }
    } catch (error) {
      setErrorCuotas(
        error.message ||
          "No se pudieron cargar las cuotas siguientes"
      );
    } finally {
      setCargandoCuotas(false);
    }
  };

  // ============================
  // BORRAR TODOS LOS GASTOS DEL MES
  // ============================

  const [modalBorrarTodo, setModalBorrarTodo] =
    useState(false);

  // Los quita de la grilla; se borran de verdad al guardar (hasta
  // entonces "Descartar cambios" los trae de vuelta).
  const confirmarBorrarTodo = () => {
    const guardados = gastos
      .filter((gasto) => !gasto.esNuevo)
      .map((gasto) => gasto.id);

    setEliminados((eliminadosActuales) => [
      ...eliminadosActuales,
      ...guardados,
    ]);

    setGastos([]);

    setFilasAbiertas(new Set());

    setModalBorrarTodo(false);

    setError("");

    setMensaje(
      `Se van a borrar ${guardados.length} gasto${
        guardados.length === 1 ? "" : "s"
      } de ${nombresMeses[mes - 1]} ${anio}. Tocá "Guardar cambios" para confirmarlo o "Descartar cambios" para deshacerlo.`
    );
  };

  // ============================
  // COPIAR GASTOS DE OTRO MES
  // ============================

  const abrirModalCopia = () => {
    setMesOrigen(mesAnterior);
    setAnioOrigen(anioMesAnterior);
    setPasoCopia("elegir");
    setParesCopia([]);
    setElegidasCopia(new Set());
    setErrorCopia("");
    setModalCopia(true);
  };

  const cerrarModalCopia = () => {
    if (copiando) return;

    setModalCopia(false);
    setErrorCopia("");
  };

  // Paso 1: trae los gastos del mes elegido y los empareja con los de
  // este mes, para elegir cuáles copiar.
  const handleCopiarGastos = async (event) => {
    event.preventDefault();

    if (
      Number(anioOrigen) === anio &&
      Number(mesOrigen) === mes
    ) {
      setErrorCopia(
        "Elegí un mes distinto al que estás viendo."
      );

      return;
    }

    try {
      setCopiando(true);
      setErrorCopia("");

      const gastosOrigen =
        await obtenerGastosMensuales(
          id,
          Number(anioOrigen),
          Number(mesOrigen)
        );

      if (gastosOrigen.length === 0) {
        setErrorCopia(
          `No hay gastos cargados en ${
            nombresMeses[mesOrigen - 1]
          } ${anioOrigen}.`
        );

        return;
      }

      const { copias, cuotasFinalizadas } =
        generarCopias({
          gastosOrigen,
          anio,
          mes,
          anioOrigen,
          mesOrigen,
          idsCategoriasValidas: new Set(
            categorias.map(
              (categoria) => categoria.id
            )
          ),
        });

      if (copias.length === 0) {
        setErrorCopia(
          "Todos los gastos de ese mes son cuotas que ya terminaron."
        );

        return;
      }

      const pares = emparejarCopias(copias, gastos);

      setParesCopia(pares);

      // Por defecto se trae todo lo que no está ya en el mes
      setElegidasCopia(
        new Set(
          pares
            .map((par, indice) => (par.yaEsta ? null : indice))
            .filter((indice) => indice !== null)
        )
      );

      setCuotasFinalizadasCopia(cuotasFinalizadas);

      setPasoCopia("revisar");
    } catch (error) {
      setErrorCopia(
        error.message ||
          "No se pudieron copiar los gastos"
      );
    } finally {
      setCopiando(false);
    }
  };

  // Paso 2: agrega a la grilla los elegidos (sin guardar).
  const confirmarCopia = () => {
    const elegidas = paresCopia.filter(
      (par, indice) =>
        !par.yaEsta && elegidasCopia.has(indice)
    );

    if (elegidas.length === 0) {
      setErrorCopia("Elegí al menos un gasto para copiar.");

      return;
    }

    const detalle = incorporarFilas(elegidas);

    const yaEstaban = paresCopia.filter(
      (par) => par.yaEsta
    ).length;

    const avisos = [
      cuotasFinalizadasCopia > 0 &&
        `${cuotasFinalizadasCopia} cuota${
          cuotasFinalizadasCopia === 1
            ? " ya finalizada no se copió"
            : "s ya finalizadas no se copiaron"
        }`,
      yaEstaban > 0 &&
        `${yaEstaban} cuota${
          yaEstaban === 1
            ? " ya estaba en este mes"
            : "s ya estaban en este mes"
        } y no se duplic${yaEstaban === 1 ? "ó" : "aron"}`,
    ].filter(Boolean);

    setMensaje(
      `Se copiaron ${elegidas.length} gasto${
        elegidas.length === 1 ? "" : "s"
      } de ${
        nombresMeses[mesOrigen - 1]
      } ${anioOrigen}${detalle}${
        avisos.length > 0 ? ` (${avisos.join("; ")})` : ""
      }. Revisalos y tocá "Guardar cambios".`
    );

    setModalCopia(false);
  };

  // Lo que se muestra en la lista para elegir qué copiar.
  const itemsCopia = paresCopia.map(
    ({ copia, existente, yaEsta }, indice) => ({
      clave: indice,
      descripcion: copia.descripcion,
      monto: copia.monto,
      detalle: copia.cuotaActual
        ? `Cuota ${copia.cuotaActual}/${copia.cuotasTotales}`
        : null,
      bloqueado: yaEsta,
      nota: yaEsta
        ? `Ya está en este mes${
            existente.descripcion?.trim() &&
            existente.descripcion.trim().toLowerCase() !==
              copia.descripcion.trim().toLowerCase()
              ? ` como "${existente.descripcion.trim()}"`
              : ""
          }: no se duplica`
        : existente
          ? "Actualiza al que ya está cargado con ese nombre"
          : null,
    })
  );

  // ============================
  // AGREGAR FILA
  // ============================

  // Lleva la pantalla a la fila y deja el cursor en la descripción
  // (en el celular abre el teclado).
  const enfocarDescripcion = (gastoId) => {
    const campo = document.querySelector(
      `[data-descripcion="${gastoId}"]`
    );

    if (!campo) return;

    campo.focus({ preventScroll: true });

    campo.scrollIntoView({
      block: "center",
      behavior: "smooth",
    });
  };

  const agregarFila = () => {
    setMensaje("");
    setError("");

    // Si ya hay una fila nueva vacía, se va a esa en vez de sumar otra.
    const vacia = gastos.find(
      (gasto) =>
        gasto.esNuevo &&
        !String(gasto.descripcion || "").trim() &&
        !Number(gasto.monto)
    );

    if (vacia) {
      flushSync(() => abrirFila(vacia.id));

      enfocarDescripcion(vacia.id);

      return;
    }

    const nuevaFila = {
      id: crypto.randomUUID(),

      // Dentro del mes que se está viendo
      fecha: obtenerFechaSugerida(anio, mes),

      descripcion: "",

      categoriaId: null,

      cuotaActual: "",

      cuotasTotales: "",

      monto: "",

      enUsd: false,

      montoUsd: "",

      cotizacion: "",

      observaciones: "",

      pagado: false,

      fijo: false,

      esNuevo: true,

      modificado: true,
    };

    // Se dibuja la fila en el momento para poder enfocarla dentro del
    // mismo toque (si no, el celular no abre el teclado).
    flushSync(() => {
      setGastos(
        (gastosActuales) => [
          ...gastosActuales,
          nuevaFila,
        ]
      );

      abrirFila(nuevaFila.id);
    });

    enfocarDescripcion(nuevaFila.id);
  };

  // ============================
  // EDITAR CELDA
  // ============================

  const actualizarCampo = (
    gastoId,
    campo,
    valor
  ) => {
    setGastos(
      (gastosActuales) =>
        gastosActuales.map(
          (gasto) => {
            if (
              gasto.id !== gastoId
            ) {
              return gasto;
            }

            const nuevo = {
              ...gasto,
              [campo]: valor,
              modificado: true,
            };

            // Gasto en dólares: los pesos salen de USD × cotización
            if (
              nuevo.enUsd &&
              (campo === "montoUsd" || campo === "cotizacion")
            ) {
              nuevo.monto =
                calcularPesos(
                  nuevo.montoUsd,
                  nuevo.cotizacion
                ) || "";
            }

            return nuevo;
          }
        )
    );

    setMensaje("");
    setError("");
  };

  // Pasa un gasto de pesos a dólares (y vuelta). Al pasar a dólares
  // se sugiere la última cotización usada.
  const alternarDolares = (gasto) => {
    setGastos((gastosActuales) =>
      gastosActuales.map((item) =>
        item.id !== gasto.id
          ? item
          : item.enUsd
            ? {
                ...item,
                enUsd: false,
                montoUsd: "",
                cotizacion: "",
                modificado: true,
              }
            : {
                ...item,
                enUsd: true,
                montoUsd: "",
                cotizacion: cotizacionSugerida,
                monto: "",
                modificado: true,
              }
      )
    );

    setMensaje("");
    setError("");
  };

  // ============================
  // MARCAR TODOS COMO PAGADOS
  // ============================

  const marcarTodosPagados = (pagado) => {
    setGastos((gastosActuales) =>
      gastosActuales.map((gasto) =>
        gasto.pagado === pagado
          ? gasto
          : { ...gasto, pagado, modificado: true }
      )
    );

    setMensaje("");
    setError("");
  };

  // ============================
  // SUGERIR CATEGORÍA
  // ============================

  // Al terminar de escribir la descripción de un gasto nuevo sin
  // categoría, se completa con la que usaste antes para esa
  // descripción.
  const sugerirCategoria = (gasto) => {
    if (!gasto.esNuevo || gasto.categoriaId) return;

    const categoriaId =
      sugeridas[
        String(gasto.descripcion || "")
          .trim()
          .toLowerCase()
      ];

    if (
      categoriaId &&
      categorias.some(
        (categoria) => categoria.id === categoriaId
      )
    ) {
      actualizarCampo(
        gasto.id,
        "categoriaId",
        categoriaId
      );
    }
  };

  // ============================
  // ELIMINAR FILA
  // ============================

  const eliminarFila = (gasto) => {
    if (!gasto.esNuevo) {
      setEliminados(
        (eliminadosActuales) => [
          ...eliminadosActuales,
          gasto.id,
        ]
      );
    }

    setGastos(
      (gastosActuales) =>
        gastosActuales.filter(
          (item) =>
            item.id !== gasto.id
        )
    );

    setMensaje("");
    setError("");
  };

  // ============================
  // VALIDAR GASTOS
  // ============================

  const validarGastos = () => {
    for (const gasto of gastos) {
      if (!gasto.fecha) {
        throw new Error(
          "Todos los gastos deben tener fecha"
        );
      }

      if (
        !gasto.descripcion.trim()
      ) {
        throw new Error(
          "Todos los gastos deben tener descripción"
        );
      }

      if (
        !Number(gasto.monto) ||
        Number(gasto.monto) <= 0
      ) {
        throw new Error(
          gasto.enUsd
            ? "Los gastos en dólares necesitan el importe en USD y la cotización"
            : "Todos los gastos deben tener un importe mayor a cero"
        );
      }

      const tieneCuotaActual =
        gasto.cuotaActual !== "" &&
        gasto.cuotaActual !== null;

      const tieneCuotasTotales =
        gasto.cuotasTotales !== "" &&
        gasto.cuotasTotales !== null;

      // Si completa una parte,
      // debe completar las dos.
      if (
        tieneCuotaActual !==
        tieneCuotasTotales
      ) {
        throw new Error(
          "Si cargás cuotas, tenés que completar la cuota actual y el total de cuotas"
        );
      }

      if (
        tieneCuotaActual &&
        tieneCuotasTotales
      ) {
        const cuotaActual =
          Number(
            gasto.cuotaActual
          );

        const cuotasTotales =
          Number(
            gasto.cuotasTotales
          );

        if (
          !Number.isInteger(
            cuotaActual
          ) ||
          !Number.isInteger(
            cuotasTotales
          ) ||
          cuotaActual <= 0 ||
          cuotasTotales <= 0
        ) {
          throw new Error(
            "Las cuotas deben ser números enteros mayores a cero"
          );
        }

        if (
          cuotaActual >
          cuotasTotales
        ) {
          throw new Error(
            "La cuota actual no puede ser mayor al total de cuotas"
          );
        }
      }
    }
  };

  // ============================
  // NORMALIZAR CUOTAS
  // ============================

  const obtenerCuotas = (gasto) => {
    const sinCuotas =
      gasto.cuotaActual === "" &&
      gasto.cuotasTotales === "";

    if (sinCuotas) {
      return {
        cuotaActual: null,
        cuotasTotales: null,
      };
    }

    return {
      cuotaActual:
        Number(
          gasto.cuotaActual
        ),

      cuotasTotales:
        Number(
          gasto.cuotasTotales
        ),
    };
  };

  // ============================
  // GUARDAR GASTOS
  // ============================

  const guardarCambios =
    async () => {
      try {
        setError("");
        setMensaje("");

        validarGastos();

        const crear = gastos
          .filter(
            (gasto) =>
              gasto.esNuevo
          )
          .map((gasto) => {
            const cuotas =
              obtenerCuotas(
                gasto
              );

            return {
              fecha:
                gasto.fecha,

              descripcion:
                gasto.descripcion,

              categoriaId:
                gasto.categoriaId,

              cuotaActual:
                cuotas.cuotaActual,

              cuotasTotales:
                cuotas.cuotasTotales,

              monto:
                Number(
                  gasto.monto
                ),

              observaciones:
                gasto.observaciones,

              pagado:
                gasto.pagado === true,

              fijo:
                gasto.fijo === true,

              gastoFijoId:
                gasto.gastoFijoId || null,

              ...datosDolar(gasto),
            };
          });

        const actualizar =
          gastos
            .filter(
              (gasto) =>
                !gasto.esNuevo &&
                gasto.modificado
            )
            .map((gasto) => {
              const cuotas =
                obtenerCuotas(
                  gasto
                );

              return {
                id:
                  gasto.id,

                fecha:
                  gasto.fecha,

                descripcion:
                  gasto.descripcion,

                categoriaId:
                  gasto.categoriaId,

                cuotaActual:
                  cuotas.cuotaActual,

                cuotasTotales:
                  cuotas.cuotasTotales,

                monto:
                  Number(
                    gasto.monto
                  ),

                observaciones:
                  gasto.observaciones,

                pagado:
                  gasto.pagado === true,

                fijo:
                  gasto.fijo === true,

                ...datosDolar(gasto),
              };
            });

        const cambioVencimiento =
          vencimiento !== vencimientoGuardado;

        if (
          crear.length === 0 &&
          actualizar.length === 0 &&
          eliminados.length === 0 &&
          !cambioVencimiento
        ) {
          setMensaje(
            "No hay cambios para guardar"
          );

          return true;
        }

        setGuardando(true);

        const resultado =
          await guardarCambiosGastos(
            id,
            {
              crear,
              actualizar,
              eliminar:
                eliminados,

              ...(cambioVencimiento && {
                vencimiento: {
                  anio,
                  mes,
                  fecha:
                    vencimiento || null,
                },
              }),
            }
          );

        await cargarDatos();

        const futuras =
          resultado?.cuotasFuturas || 0;

        const borrados = resultado?.eliminados || 0;

        setMensaje(
          [
            futuras > 0
              ? `Cambios guardados correctamente. Se cargaron ${futuras} cuota${
                  futuras === 1 ? "" : "s"
                } en los meses siguientes.`
              : "Cambios guardados correctamente",
            borrados > 0 &&
              `Se enviaron ${borrados} gasto${
                borrados === 1 ? "" : "s"
              } a la papelera: los podés restaurar durante 30 días desde Administrar.`,
          ]
            .filter(Boolean)
            .join(" ")
        );

        return true;
      } catch (error) {
        setError(
          error.message
        );

        return false;
      } finally {
        setGuardando(false);
      }
    };

  // ============================
  // SALIR CON CAMBIOS SIN GUARDAR
  // ============================

  const hayCambios =
    gastos.some(
      (gasto) => gasto.modificado
    ) ||
    eliminados.length > 0 ||
    vencimiento !== vencimientoGuardado;

  useAvisoAlCerrar(hayCambios);

  const [modalSalida, setModalSalida] =
    useState(false);

  // A dónde se va al salir (Dashboard u otro mes de este origen).
  const [destinoSalida, setDestinoSalida] =
    useState(null);

  const urlDashboard =
    `/?anio=${anio}&mes=${mes}`;

  const volver = () => {
    setModalSalida(false);

    navigate(
      destinoSalida || urlDashboard
    );
  };

  // Si hay cambios sin guardar, pregunta antes de irse.
  const irA = (destino) => {
    if (hayCambios) {
      setDestinoSalida(destino);
      setModalSalida(true);

      return;
    }

    navigate(destino);
  };

  const intentarVolver = () =>
    irA(urlDashboard);

  // Mes anterior (-1) o siguiente (+1) del mismo origen.
  const cambiarMes = (desplazamiento) => {
    const indice =
      anio * 12 + (mes - 1) + desplazamiento;

    irA(
      `/origen/${id}?anio=${Math.floor(
        indice / 12
      )}&mes=${(indice % 12) + 1}`
    );
  };

  // ============================
  // EXPORTAR A EXCEL
  // ============================

  // Baja todos los gastos guardados del mes (sin aplicar filtros).
  const exportarExcel = async () => {
    if (hayCambios) {
      setMensaje("");
      setError(
        "Guardá o descartá los cambios antes de exportar."
      );

      return;
    }

    try {
      setError("");

      await descargarExcel({
        filas: filasDeGastos({
          gastos,
          categorias,
          nombreOrigen: origen?.nombre || "",
        }),
        nombreHoja: `${nombresMeses[mes - 1]} ${anio}`,
        nombreArchivo: nombreArchivoExcel(
          origen?.nombre,
          anio,
          mes
        ),
      });

      setMensaje(
        `Se bajaron ${gastos.length} gasto${
          gastos.length === 1 ? "" : "s"
        } de ${nombresMeses[mes - 1]} ${anio}.`
      );
    } catch (error) {
      setMensaje("");
      setError(
        error.message ||
          "No se pudieron exportar los gastos"
      );
    }
  };

  // Cuántos cambios hay sin guardar (para la barra fija).
  const cantidadCambios =
    gastos.filter(
      (gasto) => gasto.modificado
    ).length +
    eliminados.length +
    (vencimiento !== vencimientoGuardado
      ? 1
      : 0);

  const guardarYSalir = async () => {
    const guardado =
      await guardarCambios();

    if (guardado) {
      volver();
    } else {
      setModalSalida(false);
    }
  };

  // ============================
  // DESCARTAR CAMBIOS
  // ============================

  const descartarCambios =
    async () => {
      setMensaje("");
      setError("");

      await cargarDatos();
    };

  // ============================
  // MODAL CATEGORÍA
  // ============================

  const abrirModalCategoria =
    () => {
      setNuevaCategoria("");
      setErrorCategoria("");
      setModalCategoria(true);
    };

  const cerrarModalCategoria =
    () => {
      if (
        guardandoCategoria
      ) {
        return;
      }

      setNuevaCategoria("");
      setErrorCategoria("");
      setModalCategoria(false);
    };

  // ============================
  // CREAR CATEGORÍA
  // ============================

  const handleCrearCategoria =
    async (event) => {
      event.preventDefault();

      const nombre =
        nuevaCategoria.trim();

      if (!nombre) {
        setErrorCategoria(
          "Ingresá un nombre para la categoría"
        );

        return;
      }

      try {
        setGuardandoCategoria(
          true
        );

        setErrorCategoria("");

        const categoria =
          await crearCategoria(
            nombre
          );

        setCategorias(
          (
            categoriasActuales
          ) => [
            ...categoriasActuales,
            categoria,
          ]
        );

        setNuevaCategoria("");
        setModalCategoria(false);
      } catch (error) {
        setErrorCategoria(
          error.message
        );
      } finally {
        setGuardandoCategoria(
          false
        );
      }
    };

  // ============================
  // TOTAL
  // ============================

  const total =
    gastos.reduce(
      (
        acumulador,
        gasto
      ) =>
        acumulador +
        (
          Number(
            gasto.monto
          ) || 0
        ),
      0
    );

  const totalPagado = gastos
    .filter((gasto) => gasto.pagado)
    .reduce(
      (acumulador, gasto) =>
        acumulador +
        (Number(gasto.monto) || 0),
      0
    );

  const totalPendiente = total - totalPagado;

  // ============================
  // CARGANDO
  // ============================

  if (cargando) {
    return (
      <p className="mensaje">
        Cargando movimientos...
      </p>
    );
  }

  // ============================
  // ERROR INICIAL
  // ============================

  if (
    error &&
    !origen
  ) {
    return (
      <p className="mensaje error">
        {error}
      </p>
    );
  }

  return (
    <main className="movimientos-page">

      {/* VOLVER */}

      <button
        type="button"
        className="boton-volver"
        onClick={intentarVolver}
      >
        ← Mis gastos
      </button>


      {/* HEADER */}

      <header className="movimientos-header">

        <div className="movimientos-titulo">

          <h1>
            {origen?.nombre}
          </h1>

          <span className="movimientos-periodo">

            <button
              type="button"
              className="boton-mes"
              onClick={() =>
                cambiarMes(-1)
              }
              aria-label="Mes anterior"
              title="Mes anterior"
            >
              ‹
            </button>

            {nombresMeses[mes - 1]}{" "}
            {anio}

            <button
              type="button"
              className="boton-mes"
              onClick={() =>
                cambiarMes(1)
              }
              aria-label="Mes siguiente"
              title="Mes siguiente"
            >
              ›
            </button>

          </span>

        </div>


        <div className="movimientos-resumen">

          <div className="movimientos-total">

            <span>
              Total del mes
            </span>

            {/* cuenta hasta el total, y de nuevo al editar */}
            <strong>
              <MontoAnimado
                valor={total}
                formatear={formatearDinero}
                duracion={1900}
              />
            </strong>

          </div>

          <div className="movimientos-vence">

            <label
              className={
                vencimiento
                  ? "campo-vencimiento"
                  : "campo-vencimiento sin-fecha"
              }
            >
              <span>
                {vencimiento
                  ? "Vence"
                  : "Vence (opcional)"}
              </span>

              <input
                type="date"
                value={vencimiento}
                onChange={(event) => {
                  setVencimiento(
                    event.target.value
                  );
                  setMensaje("");
                }}
              />
            </label>

            {totalPendiente > 0 &&
              vencimiento && (

              <small
                className={
                  vencimientoUrgente(
                    vencimiento
                  )
                    ? "aviso-vencimiento urgente"
                    : "aviso-vencimiento"
                }
              >
                {textoDiasHasta(
                  vencimiento
                )}
              </small>

            )}

          </div>

        </div>


        {gastos.length > 0 && (

          <div className="movimientos-pagos">

            {total > 0 && (
              <BarraReparto
                className="barra-origen"
                formatearDinero={formatearDinero}
                tramos={[
                  {
                    clave: "pagado",
                    etiqueta: "Pagado",
                    monto: totalPagado,
                  },
                  {
                    clave: "pendiente",
                    etiqueta: "Falta pagar",
                    monto: totalPendiente,
                  },
                ]}
              />
            )}

              <button
                type="button"
                className={
                  totalPendiente > 0
                    ? "boton-marcar-todos"
                    : "boton-marcar-todos desmarcar"
                }
                onClick={() =>
                  marcarTodosPagados(
                    totalPendiente > 0
                  )
                }
              >
                {totalPendiente > 0
                  ? "✓ Marcar todos como pagados"
                  : "Desmarcar todos"}
              </button>

          </div>

        )}

      </header>


      {/* GRILLA */}

      <section className="grilla-container">

        <div className="grilla-header">

          <h2>
            Gastos
          </h2>


          <div className="acciones-header">

            <MenuAcciones
              etiqueta={
                cargandoCuotas
                  ? "Cargando..."
                  : "Más ▾"
              }
              ariaLabel="Más acciones"
              alinear="izquierda"
              opciones={[
                gastos.length > 0 && {
                  texto: "Exportar a Excel",
                  onClick: exportarExcel,
                },
                {
                  texto: "Importar resumen PDF",
                  onClick: () =>
                    setModalImportar(true),
                },
                {
                  texto: "Copiar de otro mes",
                  onClick: abrirModalCopia,
                },
                gastos.some(
                  (gasto) =>
                    Number(gasto.cuotaActual) <
                    Number(gasto.cuotasTotales)
                ) && {
                  texto: cargandoCuotas
                    ? "Cargando cuotas..."
                    : "Cargar cuotas siguientes",
                  onClick: handleCuotasSiguientes,
                  disabled: cargandoCuotas,
                },
                {
                  texto: "+ Categoría",
                  onClick: abrirModalCategoria,
                },
                gastos.length > 0 && {
                  texto: "Borrar todos los gastos del mes",
                  onClick: () =>
                    setModalBorrarTodo(true),
                  peligro: true,
                },
              ]}
            />

            <button
              type="button"
              className="boton-agregar"
              onClick={
                agregarFila
              }
            >
              + Agregar fila
            </button>

          </div>

        </div>


        {/* SIN MOVIMIENTOS */}

        {gastos.length === 0 ? (

          <div className="sin-movimientos">

            <p>
              Todavía no hay movimientos cargados.
            </p>

            <button
              type="button"
              className="boton-agregar"
              onClick={
                agregarFila
              }
            >
              + Agregar primer gasto
            </button>

            <button
              type="button"
              className="boton-secundario"
              onClick={
                abrirModalCopia
              }
            >
              Copiar de otro mes
            </button>

            <button
              type="button"
              className="boton-secundario"
              onClick={() =>
                setModalImportar(true)
              }
            >
              Importar resumen PDF
            </button>

          </div>

        ) : (

          /* TABLA */

          <div className="tabla-wrapper">

            {/* Los filtros solo sirven si ya hay gastos guardados (las
                filas nuevas se ven siempre) */}
            {gastos.some(
              (gasto) => !gasto.esNuevo
            ) && (

            <div className="filtros-gastos">

              <input
                type="search"
                className="campo-input filtro-busqueda"
                placeholder="Buscar…"
                aria-label="Buscar gastos"
                value={busqueda}
                onChange={(event) =>
                  setBusqueda(
                    event.target.value
                  )
                }
              />

              <button
                type="button"
                className="chip-filtro"
                aria-pressed={soloSinPagar}
                onClick={() =>
                  setSoloSinPagar(
                    (valor) => !valor
                  )
                }
              >
                Sin pagar
              </button>

              <button
                type="button"
                className="chip-filtro"
                aria-pressed={soloCuotas}
                onClick={() =>
                  setSoloCuotas(
                    (valor) => !valor
                  )
                }
              >
                En cuotas
              </button>

              <select
                className="campo-input filtro-categoria"
                aria-label="Filtrar por categoría"
                value={filtroCategoria}
                onChange={(event) =>
                  setFiltroCategoria(
                    event.target.value
                  )
                }
              >
                <option value="">
                  Todas las categorías
                </option>

                <option value="sin">
                  Sin categoría
                </option>

                {categorias.map(
                  (categoria) => (
                    <option
                      key={categoria.id}
                      value={categoria.id}
                    >
                      {categoria.nombre}
                    </option>
                  )
                )}
              </select>

              {hayFiltros && (

                <span className="filtros-resultado">
                  Mostrando{" "}
                  {
                    gastos.filter(
                      pasaFiltros
                    ).length
                  }{" "}
                  de {gastos.length}

                  <button
                    type="button"
                    className="boton-limpiar-filtros"
                    onClick={
                      limpiarFiltros
                    }
                  >
                    Limpiar
                  </button>
                </span>

              )}

            </div>

            )}

            <table className="tabla-gastos tabla-movimientos">

              <thead>

                <tr>

                  <th>
                    Fecha
                  </th>

                  <th>
                    Descripción
                  </th>

                  <th>
                    Categoría
                  </th>

                  <th>
                    Cuotas
                  </th>

                  <th>
                    Importe
                  </th>

                  <th>
                    Observaciones
                  </th>

                  <th>
                    Pagado
                  </th>

                  <th />

                </tr>

              </thead>


              <tbody>

                {gastos
                  .filter(pasaFiltros)
                  .map(
                  (gasto) => (

                    <tr
                      key={gasto.id}
                      className={[
                        gasto.modificado
                          ? "fila-modificada"
                          : "",
                        cuotasTerminadas(gasto)
                          ? "fila-finalizada"
                          : "",
                        gasto.pagado
                          ? "fila-pagada"
                          : "",
                        filaCompacta(gasto)
                          ? "fila-compacta"
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >

                      {/* FECHA */}

                      <td data-label="Fecha">

                        <input
                          type="date"
                          value={
                            gasto.fecha
                          }
                          onChange={(
                            event
                          ) =>
                            actualizarCampo(
                              gasto.id,
                              "fecha",
                              event
                                .target
                                .value
                            )
                          }
                        />

                      </td>


                      {/* DESCRIPCIÓN */}

                      <td data-label="Descripción">

                        <input
                          type="text"
                          value={
                            gasto.descripcion
                          }
                          placeholder="Descripción"
                          data-descripcion={
                            gasto.id
                          }
                          onBlur={() =>
                            sugerirCategoria(
                              gasto
                            )
                          }
                          onChange={(
                            event
                          ) =>
                            actualizarCampo(
                              gasto.id,
                              "descripcion",
                              event
                                .target
                                .value
                            )
                          }
                        />

                        {cuentaCompartida &&
                          !gasto.esNuevo &&
                          textoAutoria(gasto) && (

                          <small className="gasto-autor">
                            {textoAutoria(gasto)}
                          </small>

                        )}

                      </td>


                      {/* CATEGORÍA */}

                      <td data-label="Categoría">

                        <select
                          value={
                            gasto.categoriaId ||
                            ""
                          }
                          onChange={(
                            event
                          ) =>
                            actualizarCampo(
                              gasto.id,
                              "categoriaId",
                              event
                                .target
                                .value
                                ? Number(
                                    event
                                      .target
                                      .value
                                  )
                                : null
                            )
                          }
                        >

                          <option value="">
                            Sin categoría
                          </option>

                          {categorias.map(
                            (
                              categoria
                            ) => (

                              <option
                                key={
                                  categoria.id
                                }
                                value={
                                  categoria.id
                                }
                              >
                                {
                                  categoria.nombre
                                }
                              </option>

                            )
                          )}

                        </select>

                      </td>


                      {/* CUOTAS */}

                      <td data-label="Cuotas">

                        <div className="campo-cuotas">

                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={
                              gasto.cuotaActual
                            }
                            placeholder="-"
                            onChange={(
                              event
                            ) =>
                              actualizarCampo(
                                gasto.id,
                                "cuotaActual",
                                event
                                  .target
                                  .value
                              )
                            }
                          />

                          <span>
                            /
                          </span>

                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={
                              gasto.cuotasTotales
                            }
                            placeholder="-"
                            onChange={(
                              event
                            ) =>
                              actualizarCampo(
                                gasto.id,
                                "cuotasTotales",
                                event
                                  .target
                                  .value
                              )
                            }
                          />

                          {cuotasTerminadas(gasto) && (

                            <span
                              className="etiqueta-finalizada"
                              title="Cuotas finalizadas"
                            >
                              Final
                            </span>

                          )}

                        </div>

                      </td>


                      {/* IMPORTE */}

                      <td data-label="Importe">

                        {gasto.enUsd ? (

                          <div className="importe-usd">

                            <label>
                              <span>US$</span>

                              <CampoImporte
                                value={gasto.montoUsd}
                                placeholder="0"
                                aria-label="Importe en dólares"
                                onChange={(valor) =>
                                  actualizarCampo(
                                    gasto.id,
                                    "montoUsd",
                                    valor
                                  )
                                }
                              />
                            </label>

                            <label>
                              <span>Cotiz.</span>

                              <CampoImporte
                                value={gasto.cotizacion}
                                placeholder="0"
                                aria-label="Cotización (pesos por dólar)"
                                onChange={(valor) =>
                                  actualizarCampo(
                                    gasto.id,
                                    "cotizacion",
                                    valor
                                  )
                                }
                              />
                            </label>

                            {referencias.length > 0 && (

                              <span
                                className="cotizaciones-ref"
                                role="group"
                                aria-label="Cotizaciones de referencia"
                              >

                                {referencias.map((ref) => (

                                  <button
                                    key={ref.casa}
                                    type="button"
                                    className="boton-cotizacion"
                                    title={`Usar el dólar ${ref.nombre} de hoy`}
                                    onClick={() =>
                                      actualizarCampo(
                                        gasto.id,
                                        "cotizacion",
                                        ref.venta
                                      )
                                    }
                                  >
                                    {ref.nombre}{" "}
                                    {new Intl.NumberFormat(
                                      "es-AR",
                                      {
                                        maximumFractionDigits: 2,
                                      }
                                    ).format(ref.venta)}
                                  </button>

                                ))}

                              </span>

                            )}

                            <small>
                              ={" "}
                              {formatearImporte(
                                gasto.monto
                              )}
                            </small>

                          </div>

                        ) : (

                        <CampoImporte
                          value={
                            gasto.monto
                          }
                          placeholder="0"
                          aria-label="Importe"
                          onChange={(
                            valor
                          ) =>
                            actualizarCampo(
                              gasto.id,
                              "monto",
                              valor
                            )
                          }
                        />

                        )}

                      </td>


                      {/* OBSERVACIONES */}

                      <td data-label="Observaciones">

                        <input
                          type="text"
                          value={
                            gasto.observaciones ||
                            ""
                          }
                          placeholder="Opcional"
                          onChange={(
                            event
                          ) =>
                            actualizarCampo(
                              gasto.id,
                              "observaciones",
                              event
                                .target
                                .value
                            )
                          }
                        />

                      </td>


                      {/* PAGADO */}

                      <td className="celda-pagado">

                        <button
                          type="button"
                          className="boton-pagado"
                          aria-pressed={gasto.pagado}
                          title={
                            gasto.pagado
                              ? "Pagado (tocá para desmarcar)"
                              : "Marcar como pagado"
                          }
                          onClick={() =>
                            actualizarCampo(
                              gasto.id,
                              "pagado",
                              !gasto.pagado
                            )
                          }
                        >
                          <span aria-hidden="true">
                            ✓
                          </span>

                          <span className="boton-pagado-texto">
                            {gasto.pagado
                              ? "Pagado"
                              : "Sin pagar"}
                          </span>
                        </button>

                      </td>


                      {/* FIJO + ELIMINAR */}

                      <td className="celda-acciones">

                        <button
                          type="button"
                          className="boton-fijo"
                          aria-pressed={gasto.enUsd === true}
                          onClick={() =>
                            alternarDolares(gasto)
                          }
                          title={
                            gasto.enUsd
                              ? "Gasto en dólares (tocá para cargarlo en pesos)"
                              : "Cargar el importe en dólares"
                          }
                        >
                          USD
                        </button>

                        {!(
                          Number(gasto.cuotaActual) > 0
                        ) && (

                          <button
                            type="button"
                            className="boton-fijo"
                            aria-pressed={
                              gasto.fijo === true
                            }
                            onClick={() =>
                              actualizarCampo(
                                gasto.id,
                                "fijo",
                                !gasto.fijo
                              )
                            }
                            title={
                              gasto.fijo
                                ? "Se carga solo todos los meses (tocá para que deje de repetirse)"
                                : "Repetir todos los meses"
                            }
                          >
                            Fijo
                          </button>

                        )}

                        <button
                          type="button"
                          className="boton-eliminar"
                          onClick={() =>
                            eliminarFila(
                              gasto
                            )
                          }
                          title="Eliminar"
                        >
                          ×
                        </button>

                        {/* celular: volver a la vista de una línea */}
                        <button
                          type="button"
                          className="boton-plegar"
                          onClick={() =>
                            plegarFila(
                              gasto.id
                            )
                          }
                          title="Plegar"
                        >
                          Listo
                        </button>

                      </td>


                      {/* CELULAR: VISTA DE UNA LÍNEA */}

                      <td className="celda-resumen-movil">

                        <button
                          type="button"
                          className="resumen-movil"
                          onClick={() =>
                            abrirFila(
                              gasto.id
                            )
                          }
                        >

                          <span className="resumen-movil-linea">

                            <span className="resumen-movil-descripcion">
                              {gasto.descripcion}
                            </span>

                            <span className="resumen-movil-importe">
                              {formatearImporte(
                                gasto.monto
                              )}
                            </span>

                          </span>

                          <span className="resumen-movil-detalle">
                            {[
                              fechaCorta(
                                gasto.fecha
                              ),
                              categorias.find(
                                (categoria) =>
                                  categoria.id ===
                                  Number(
                                    gasto.categoriaId
                                  )
                              )?.nombre,
                              gasto.cuotaActual &&
                              gasto.cuotasTotales
                                ? `Cuota ${gasto.cuotaActual}/${gasto.cuotasTotales}`
                                : "",
                              gasto.enUsd
                                ? formatearDolares(
                                    gasto.montoUsd
                                  )
                                : "",
                              gasto.fijo
                                ? "Fijo"
                                : "",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>

                        </button>

                      </td>

                    </tr>

                  )
                )}

              </tbody>

            </table>

          </div>

        )}


        {/* ERROR */}

        {error && (

          <p className="mensaje error">
            {error}
          </p>

        )}


        {/* ÉXITO */}

        {mensaje && (

          <p className="mensaje-exito">
            {mensaje}
          </p>

        )}


        {/* ACCIONES */}

        <div
          className={
            hayCambios
              ? "acciones-grilla barra-fija"
              : "acciones-grilla"
          }
        >

          {hayCambios && (

            <span className="barra-cambios-texto">
              {cantidadCambios} cambio
              {cantidadCambios === 1
                ? ""
                : "s"}{" "}
              sin guardar
            </span>

          )}

          <button
            type="button"
            className="boton-cancelar"
            onClick={
              descartarCambios
            }
            disabled={
              guardando
            }
          >
            Descartar cambios
          </button>

          <button
            type="button"
            className="boton-guardar"
            onClick={
              guardarCambios
            }
            disabled={
              guardando
            }
          >
            {guardando
              ? "Guardando..."
              : "Guardar cambios"}
          </button>

        </div>

      </section>


      {/* MODAL CATEGORÍA */}

      {modalCategoria && (

        <div className="modal-overlay">

          <div className="modal">

            <div className="modal-header">

              <div>

                <span className="modal-label">
                  Nueva categoría
                </span>

                <h2>
                  Agregar categoría
                </h2>

              </div>


              <button
                type="button"
                className="modal-cerrar"
                onClick={
                  cerrarModalCategoria
                }
              >
                ×
              </button>

            </div>


            <form
              onSubmit={
                handleCrearCategoria
              }
            >

              <label
                htmlFor="nuevaCategoria"
                className="campo-label"
              >
                Nombre
              </label>


              <input
                id="nuevaCategoria"
                type="text"
                className="campo-input"
                value={
                  nuevaCategoria
                }
                placeholder="Ej: Supermercado"
                autoFocus
                onChange={(
                  event
                ) =>
                  setNuevaCategoria(
                    event
                      .target
                      .value
                  )
                }
              />


              {errorCategoria && (

                <p className="modal-error">
                  {errorCategoria}
                </p>

              )}


              <div className="modal-acciones">

                <button
                  type="button"
                  className="boton-cancelar"
                  onClick={
                    cerrarModalCategoria
                  }
                  disabled={
                    guardandoCategoria
                  }
                >
                  Cancelar
                </button>


                <button
                  type="submit"
                  className="boton-guardar"
                  disabled={
                    guardandoCategoria
                  }
                >
                  {guardandoCategoria
                    ? "Guardando..."
                    : "Guardar"}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}


      {/* MODAL CAMBIOS SIN GUARDAR */}

      {modalSalida && (
        <ConfirmarSalida
          guardando={guardando}
          onGuardar={guardarYSalir}
          onSalir={volver}
          onCancelar={() => {
            setModalSalida(false);
            setDestinoSalida(null);
          }}
        />
      )}


      {/* MODAL COPIAR DE OTRO MES */}

      {modalCopia && (

        <div className="modal-overlay">

          <div className="modal">

            <div className="modal-header">

              <div>

                <span className="modal-label">
                  Copiar gastos
                </span>

                <h2>
                  {pasoCopia === "elegir"
                    ? "Copiar de otro mes"
                    : "¿Qué gastos copiar?"}
                </h2>

              </div>

              <button
                type="button"
                className="modal-cerrar"
                onClick={
                  cerrarModalCopia
                }
              >
                ×
              </button>

            </div>


            {pasoCopia === "elegir" ? (

            <>

            <p className="modal-ayuda">
              Elegí el mes del que querés traer
              gastos de este origen a{" "}
              {nombresMeses[mes - 1]} {anio}.
              Después elegís si copiar todos o
              solo algunos. Las cuotas que ya
              están en este mes no se duplican.
            </p>


            <form
              onSubmit={
                handleCopiarGastos
              }
            >

              <div className="fila-selectores">

                <div>

                  <label
                    htmlFor="mesOrigen"
                    className="campo-label"
                  >
                    Mes
                  </label>

                  <select
                    id="mesOrigen"
                    className="campo-input"
                    value={mesOrigen}
                    onChange={(event) =>
                      setMesOrigen(
                        Number(
                          event.target.value
                        )
                      )
                    }
                  >
                    {nombresMeses.map(
                      (nombre, indice) => (
                        <option
                          key={nombre}
                          value={indice + 1}
                        >
                          {nombre}
                        </option>
                      )
                    )}
                  </select>

                </div>

                <div>

                  <label
                    htmlFor="anioOrigen"
                    className="campo-label"
                  >
                    Año
                  </label>

                  <select
                    id="anioOrigen"
                    className="campo-input"
                    value={anioOrigen}
                    onChange={(event) =>
                      setAnioOrigen(
                        Number(
                          event.target.value
                        )
                      )
                    }
                  >
                    {[0, 1, 2, 3, 4, 5].map(
                      (resta) => (
                        <option
                          key={resta}
                          value={
                            anio + 1 - resta
                          }
                        >
                          {anio + 1 - resta}
                        </option>
                      )
                    )}
                  </select>

                </div>

              </div>


              {errorCopia && (

                <p className="modal-error">
                  {errorCopia}
                </p>

              )}


              <div className="modal-acciones">

                <button
                  type="button"
                  className="boton-cancelar"
                  onClick={
                    cerrarModalCopia
                  }
                  disabled={copiando}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="boton-guardar"
                  disabled={copiando}
                >
                  {copiando
                    ? "Buscando..."
                    : "Ver gastos"}
                </button>

              </div>

            </form>

            </>

            ) : (

            <>

              <p className="modal-ayuda">
                De {nombresMeses[mesOrigen - 1]}{" "}
                {anioOrigen} a{" "}
                {nombresMeses[mes - 1]} {anio}.
                Si ya hay un gasto con la misma
                descripción, se actualiza con los
                datos del mes elegido. Podés
                revisarlos antes de guardar.
                {cuotasFinalizadasCopia > 0 &&
                  ` ${cuotasFinalizadasCopia} cuota${
                    cuotasFinalizadasCopia === 1
                      ? " ya terminó y no aparece"
                      : "s ya terminaron y no aparecen"
                  }.`}
              </p>

              <ElegirGastos
                items={itemsCopia}
                elegidos={elegidasCopia}
                onCambiar={setElegidasCopia}
              />

              {errorCopia && (

                <p className="modal-error">
                  {errorCopia}
                </p>

              )}

              <div className="modal-acciones">

                <button
                  type="button"
                  className="boton-cancelar"
                  onClick={() => {
                    setPasoCopia("elegir");
                    setErrorCopia("");
                  }}
                >
                  Volver
                </button>

                <button
                  type="button"
                  className="boton-guardar"
                  onClick={confirmarCopia}
                  disabled={
                    !itemsCopia.some(
                      (item) =>
                        !item.bloqueado &&
                        elegidasCopia.has(item.clave)
                    )
                  }
                >
                  Copiar elegidos
                </button>

              </div>

            </>

            )}

          </div>

        </div>

      )}


      {/* MODAL CARGAR CUOTAS SIGUIENTES */}

      {modalCuotas && (

        <div className="modal-overlay">

          <div className="modal">

            <div className="modal-header">

              <div>

                <span className="modal-label">
                  Cuotas
                </span>

                <h2>
                  Cargar cuotas siguientes
                </h2>

              </div>

              <button
                type="button"
                className="modal-cerrar"
                onClick={cerrarModalCuotas}
              >
                ×
              </button>

            </div>

            <form onSubmit={confirmarCuotasSiguientes}>

              <p className="modal-ayuda">
                Elegí de qué compras cargar las
                cuotas en los meses siguientes y
                cuántas. Las que ya están cargadas
                no se duplican.
              </p>

              <ElegirGastos
                items={gastosConCuotasPendientes.map(
                  (gasto) => ({
                    clave: gasto.id,
                    descripcion: gasto.descripcion,
                    monto: gasto.monto,
                    detalle: `Cuota ${gasto.cuotaActual}/${
                      gasto.cuotasTotales
                    } · faltan ${
                      Number(gasto.cuotasTotales) -
                      Number(gasto.cuotaActual)
                    }`,
                  })
                )}
                elegidos={elegidosCuotas}
                onCambiar={setElegidosCuotas}
                disabled={cargandoCuotas}
              />

              <div
                className="elegir-cantidad"
                role="radiogroup"
                aria-label="Cuántas cuotas siguientes cargar"
              >

                <label>
                  <input
                    type="radio"
                    name="modoCuotas"
                    checked={modoCuotas === "una"}
                    onChange={() => setModoCuotas("una")}
                  />
                  Solo la próxima
                </label>

                <label>
                  <input
                    type="radio"
                    name="modoCuotas"
                    checked={modoCuotas === "varias"}
                    onChange={() => setModoCuotas("varias")}
                  />
                  Las próximas
                  <input
                    type="number"
                    className="campo-input"
                    min="1"
                    step="1"
                    aria-label="Cantidad de cuotas"
                    value={cantidadCuotas}
                    onFocus={() => setModoCuotas("varias")}
                    onChange={(event) =>
                      setCantidadCuotas(event.target.value)
                    }
                  />
                </label>

                <label>
                  <input
                    type="radio"
                    name="modoCuotas"
                    checked={modoCuotas === "todas"}
                    onChange={() => setModoCuotas("todas")}
                  />
                  Todas las que faltan
                </label>

              </div>

              {errorCuotas && (
                <p className="modal-error">
                  {errorCuotas}
                </p>
              )}

              <div className="modal-acciones">

                <button
                  type="button"
                  className="boton-cancelar"
                  onClick={cerrarModalCuotas}
                  disabled={cargandoCuotas}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="boton-guardar"
                  disabled={
                    cargandoCuotas ||
                    elegidosCuotas.size === 0
                  }
                >
                  {cargandoCuotas
                    ? "Cargando..."
                    : "Cargar cuotas"}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}


      {/* MODAL BORRAR TODOS LOS GASTOS DEL MES */}

      {modalBorrarTodo && (

        <div className="modal-overlay">

          <div className="modal">

            <div className="modal-header">

              <div>

                <span className="modal-label">
                  Borrar gastos
                </span>

                <h2>
                  ¿Borrar todos los gastos de{" "}
                  {nombresMeses[mes - 1]} {anio}?
                </h2>

              </div>

              <button
                type="button"
                className="modal-cerrar"
                onClick={() =>
                  setModalBorrarTodo(false)
                }
              >
                ×
              </button>

            </div>

            <p className="modal-ayuda">
              Se quitan los {gastos.length} gasto
              {gastos.length === 1 ? "" : "s"} de{" "}
              {origen?.nombre || "este origen"} en
              este mes. Se borran recién cuando
              tocás "Guardar cambios"; hasta ahí
              podés deshacerlo con "Descartar
              cambios". Las cuotas de los meses
              siguientes no se tocan, y los gastos
              fijos que borres no vuelven a
              cargarse solos este mes.
            </p>

            <div className="modal-acciones">

              <button
                type="button"
                className="boton-cancelar"
                onClick={() =>
                  setModalBorrarTodo(false)
                }
              >
                Cancelar
              </button>

              <button
                type="button"
                className="boton-guardar boton-peligro"
                onClick={confirmarBorrarTodo}
              >
                Borrar todos
              </button>

            </div>

          </div>

        </div>

      )}


      {/* MODAL IMPORTAR RESUMEN PDF */}

      {modalImportar && (

        <ImportarResumen
          anio={anio}
          mes={mes}
          nombreMes={nombresMeses[mes - 1]}
          categorias={categorias}
          existentes={gastos}
          origenId={id}
          onCerrar={() =>
            setModalImportar(false)
          }
          onImportar={
            handleImportarResumen
          }
        />

      )}

    </main>
  );
};

export default Movimientos;