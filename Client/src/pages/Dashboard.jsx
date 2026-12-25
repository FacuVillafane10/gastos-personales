import "../styles/dashboard.css";
import { useEffect, useRef, useState } from "react";

import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router";

import {
  crearOrigen,
  guardarCambiosGastos,
  leerMesGuardado,
  obtenerCategorias,
  obtenerCopiaSeguridad,
  obtenerEvolucionGastos,
  obtenerGastosMensuales,
  obtenerResumenMensual,
  obtenerSuscripciones,
  obtenerUsuarioActual,
  precargarAhorros,
  precargarIngresos,
  precargarOrigen,
  cerrarSesion,
} from "../services/api";

import {
  emparejarCopias,
  generarCopias,
} from "../utils/copiarGastos";
import {
  descargarExcel,
  filasMesCompleto,
  nombreArchivoExcel,
} from "../utils/exportarExcel";
import {
  descargarCopia,
  textoCopiaBajada,
} from "../utils/copiaSeguridad";

import ComparativaTarjetas from "../components/ComparativaTarjetas";
import CuotasPendientes from "../components/CuotasPendientes";
import EvolucionGastos from "../components/EvolucionGastos";
import Suscripciones from "../components/Suscripciones";
import ElegirGastos from "../components/ElegirGastos";
import GastoRapido from "../components/GastoRapido";
import MenuAcciones from "../components/MenuAcciones";
import CerrarSesionTodos from "../components/CerrarSesionTodos";
import BarraReparto from "../components/BarraReparto";
import PiePagina from "../components/PiePagina";
import { TarjetaInstalar } from "../components/InstalarApp";
import BotonTema from "../components/BotonTema";
import { useContarHasta } from "../hooks/useContarHasta";
import {
  descartarVisitaNueva,
  hayVisitaNuevaPendiente,
} from "../utils/visita";
import { formatearMonto } from "../utils/moneda";
import {
  partesFecha,
  textoDiasHasta,
  textoVencimiento,
  vencimientoUrgente,
} from "../utils/fechas";
import GastosPorCategoria from "../components/GastosPorCategoria";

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

// Props para precargar una sección antes del clic (al tocar, el celular
// también dispara onPointerEnter; onFocus es para el teclado).
const alAcercarse = (precargar) => ({
  onPointerEnter: precargar,
  onFocus: precargar,
});

const Dashboard = () => {
  const fechaActual = new Date();
  const navigate = useNavigate();
  const [usuario, setUsuario] = useState(null);

  // El mes que se está viendo vive en la dirección (?anio=&mes=),
  // así se conserva al volver desde un origen o al recargar.
  const [searchParams, setSearchParams] =
    useSearchParams();

  const anioUrl = Number(
    searchParams.get("anio")
  );

  const mesUrl = Number(
    searchParams.get("mes")
  );

  // Al abrir la app de cero (por ejemplo, desde el ícono del iPhone, que
  // guarda la dirección con el mes en que se creó), se arranca en el mes
  // actual aunque la dirección diga otro. Dentro de la misma visita se
  // respeta el mes de la dirección.
  const [ignorarMesUrl, setIgnorarMesUrl] = useState(
    () =>
      hayVisitaNuevaPendiente() &&
      (searchParams.has("anio") ||
        searchParams.has("mes"))
  );

  useEffect(() => {
    descartarVisitaNueva();

    if (ignorarMesUrl) {
      setSearchParams({}, { replace: true });
      setIgnorarMesUrl(false);
    }
    // solo al montar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const anio =
    !ignorarMesUrl &&
    Number.isInteger(anioUrl) &&
    anioUrl >= 2000 &&
    anioUrl <= 2100
      ? anioUrl
      : fechaActual.getFullYear();

  const mes =
    !ignorarMesUrl &&
    Number.isInteger(mesUrl) &&
    mesUrl >= 1 &&
    mesUrl <= 12
      ? mesUrl
      : fechaActual.getMonth() + 1;

  const irAMes = (nuevoAnio, nuevoMes) => {
    setAvisoCopia("");
    setAvisoExportar({ texto: "", error: false });

    setSearchParams(
      {
        anio: String(nuevoAnio),
        mes: String(nuevoMes),
      },
      { replace: true }
    );
  };

  // Lo último que se vio de este mes: al volver de otra sección se
  // muestra desde el primer cuadro (ver cargarResumen).
  const [inicial] = useState(() => leerMesGuardado(anio, mes));

  const [resumen, setResumen] = useState(inicial.resumen);

  // Totales de los últimos 6 meses (gráfico de evolución). Guarda el mes
  // pedido para no mostrar datos de otro mes si se cambió mientras cargaba.
  const [evolucion, setEvolucion] = useState(inicial.evolucion);

  // Cobros que se repiten cada mes (se pide después del resumen)
  const [suscripciones, setSuscripciones] = useState(
    inicial.suscripciones
  );

  const [cargando, setCargando] = useState(!inicial.resumen);

  const [error, setError] = useState("");

  // Confirmación de "Cerrar sesión en todos los dispositivos"
  const [confirmarCerrarTodos, setConfirmarCerrarTodos] =
    useState(false);

  // Modal nuevo origen
  const [modalAbierto, setModalAbierto] =
    useState(false);

  const [nuevoOrigen, setNuevoOrigen] =
    useState("");

  const [guardandoOrigen, setGuardandoOrigen] =
    useState(false);

  const [errorOrigen, setErrorOrigen] =
    useState("");

  // Modal copiar gastos de otro mes (todos los orígenes)
  const mesPrevio = mes === 1 ? 12 : mes - 1;

  const anioPrevio = mes === 1 ? anio - 1 : anio;

  const [modalCopia, setModalCopia] =
    useState(false);

  const [pasoCopia, setPasoCopia] =
    useState("elegir");

  const [mesOrigen, setMesOrigen] =
    useState(mesPrevio);

  const [anioOrigen, setAnioOrigen] =
    useState(anioPrevio);

  const [planCopia, setPlanCopia] =
    useState([]);

  const [errorCopia, setErrorCopia] =
    useState("");

  const [procesandoCopia, setProcesandoCopia] =
    useState(false);

  // Gastos elegidos para copiar: "origenId:índice" de cada par
  const [elegidasCopia, setElegidasCopia] =
    useState(() => new Set());

  const [avisoCopia, setAvisoCopia] =
    useState("");

  const [modalGastoRapido, setModalGastoRapido] =
    useState(false);

  // Exportar a Excel todos los gastos del mes
  const [exportando, setExportando] =
    useState(false);

  const [avisoExportar, setAvisoExportar] =
    useState({ texto: "", error: false });

  // Copia de seguridad con todos los datos de la cuenta
  const [bajandoCopia, setBajandoCopia] =
    useState(false);

  // =========================
  // CARGAR RESUMEN
  // =========================

  // Número del último pedido: si se cambia de mes mientras carga, la
  // respuesta del mes anterior se descarta.
  const pedidoRef = useRef(0);

  // Se piden después del resumen, que es el que carga los gastos fijos
  // del mes. Si alguno falla, su tarjeta no se muestra y el resto sigue
  // igual.
  const cargarComplemento = async (
    pedir,
    guardar,
    pedido,
    nombre
  ) => {
    try {
      const data = await pedir(anio, mes);

      if (pedido === pedidoRef.current) guardar(data);
    } catch (error) {
      console.error(
        `No se pudo cargar: ${nombre}`,
        error
      );

      if (pedido === pedidoRef.current) guardar(null);
    }
  };

  const cargarResumen = async () => {
    const pedido = ++pedidoRef.current;

    // Si ese mes se vio hace poco, se muestra ya y se actualiza en
    // cuanto llega la respuesta.
    const guardado = leerMesGuardado(anio, mes);

    if (guardado.resumen) {
      setResumen(guardado.resumen);
      setEvolucion(guardado.evolucion);
      setSuscripciones(guardado.suscripciones);
    }

    setCargando(!guardado.resumen);
    setError("");

    try {
      const data = await obtenerResumenMensual(
        anio,
        mes
      );

      if (pedido !== pedidoRef.current) return;

      setResumen(data);

      cargarComplemento(
        obtenerEvolucionGastos,
        setEvolucion,
        pedido,
        "evolución de gastos"
      );

      cargarComplemento(
        obtenerSuscripciones,
        setSuscripciones,
        pedido,
        "suscripciones"
      );
    } catch (error) {
      if (pedido === pedidoRef.current) {
        setError(error.message);
      }
    } finally {
      if (pedido === pedidoRef.current) {
        setCargando(false);
      }
    }
  };

  useEffect(() => {
    cargarResumen();
  }, [anio, mes]);

 useEffect(() => {
  const cargarUsuario = async () => {
    try {
      const data =
        await obtenerUsuarioActual();

      setUsuario(data);
    } catch (error) {
      console.error(
        "No se pudo obtener el usuario",
        error
      );
    }
  };

  cargarUsuario();
}, []);



const handleCerrarSesion = async () => {
  try {
    await cerrarSesion();

    navigate("/login", {
      replace: true,
    });
  } catch (error) {
    setError(
      error.message ||
        "No se pudo cerrar la sesión"
    );
  }
};
  // =========================
  // COPIAR GASTOS DE OTRO MES
  // =========================

  const abrirModalCopia = () => {
    setMesOrigen(mesPrevio);
    setAnioOrigen(anioPrevio);
    setPasoCopia("elegir");
    setPlanCopia([]);
    setElegidasCopia(new Set());
    setErrorCopia("");
    setModalCopia(true);
  };

  const cerrarModalCopia = () => {
    if (procesandoCopia) return;

    setModalCopia(false);
    setErrorCopia("");
  };

  // =========================
  // COPIA DE SEGURIDAD
  // =========================

  // Baja en un archivo todos los datos de la cuenta que se está viendo
  // (la propia o la de la familia elegida): todos los meses, orígenes,
  // categorías, gastos fijos, ingresos y ahorros.
  const bajarCopiaSeguridad = async () => {
    try {
      setBajandoCopia(true);
      setAvisoExportar({
        texto: "Preparando la copia de seguridad...",
        error: false,
      });

      const copia = await obtenerCopiaSeguridad();

      descargarCopia(copia);

      setAvisoExportar({
        texto: textoCopiaBajada(copia),
        error: false,
      });
    } catch (error) {
      setAvisoExportar({
        texto:
          error.message ||
          "No se pudo bajar la copia de seguridad",
        error: true,
      });
    } finally {
      setBajandoCopia(false);
    }
  };

  // =========================
  // EXPORTAR EL MES A EXCEL (CSV)
  // =========================

  // Baja en un solo archivo los gastos del mes de todos los orígenes.
  const exportarMes = async () => {
    try {
      setExportando(true);
      setAvisoExportar({ texto: "", error: false });

      const [categorias, grupos] = await Promise.all([
        obtenerCategorias(),

        Promise.all(
          resumen.origenes.map(async (origen) => ({
            origen,
            gastos: await obtenerGastosMensuales(
              origen.id,
              anio,
              mes
            ),
          }))
        ),
      ]);

      const filas = filasMesCompleto({
        grupos,
        categorias,
      });

      const cantidad = filas.length;

      if (cantidad === 0) {
        setAvisoExportar({
          texto: `No hay gastos cargados en ${
            nombresMeses[mes - 1]
          } ${anio}.`,
          error: false,
        });

        return;
      }

      await descargarExcel({
        filas,
        nombreHoja: `${nombresMeses[mes - 1]} ${anio}`,
        nombreArchivo: nombreArchivoExcel("", anio, mes),
      });

      setAvisoExportar({
        texto: `Se bajaron ${cantidad} gasto${
          cantidad === 1 ? "" : "s"
        } de ${nombresMeses[mes - 1]} ${anio}.`,
        error: false,
      });
    } catch (error) {
      setAvisoExportar({
        texto:
          error.message ||
          "No se pudieron exportar los gastos",
        error: true,
      });
    } finally {
      setExportando(false);
    }
  };

  // Paso 1: arma la vista previa, sin guardar nada
  const revisarCopia = async (event) => {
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
      setProcesandoCopia(true);
      setErrorCopia("");

      const categorias =
        await obtenerCategorias();

      const idsCategoriasValidas = new Set(
        categorias.map(
          (categoria) => categoria.id
        )
      );

      const items = await Promise.all(
        resumen.origenes.map(
          async (origen) => {
            const [
              gastosOrigen,
              gastosDestino,
            ] = await Promise.all([
              obtenerGastosMensuales(
                origen.id,
                Number(anioOrigen),
                Number(mesOrigen)
              ),

              obtenerGastosMensuales(
                origen.id,
                anio,
                mes
              ),
            ]);

            const {
              copias,
              cuotasFinalizadas,
            } = generarCopias({
              gastosOrigen,
              anio,
              mes,
              anioOrigen,
              mesOrigen,
              idsCategoriasValidas,
            });

            // Las cuotas que ya están en el mes destino no se
            // vuelven a traer (yaEsta).
            return {
              origen,

              tieneGastos:
                gastosOrigen.length > 0,

              cuotasFinalizadas,

              pares: emparejarCopias(
                copias,
                gastosDestino
              ),
            };
          }
        )
      );

      const conGastos = items.filter(
        (item) => item.tieneGastos
      );

      const claves = conGastos.flatMap((item) =>
        item.pares
          .map((par, indice) =>
            par.yaEsta
              ? null
              : `${item.origen.id}:${indice}`
          )
          .filter(Boolean)
      );

      if (claves.length === 0) {
        const hayCopias = conGastos.some(
          (item) => item.pares.length > 0
        );

        setErrorCopia(
          conGastos.length === 0
            ? `No hay gastos cargados en ${
                nombresMeses[mesOrigen - 1]
              } ${anioOrigen}.`
            : hayCopias
              ? "Las cuotas de ese mes ya están cargadas en este mes."
              : "Todos los gastos de ese mes son cuotas que ya terminaron."
        );

        return;
      }

      setPlanCopia(conGastos);

      // Por defecto se trae todo lo que no está ya en el mes
      setElegidasCopia(new Set(claves));

      setPasoCopia("revisar");
    } catch (error) {
      setErrorCopia(
        error.message ||
          "No se pudo preparar la copia"
      );
    } finally {
      setProcesandoCopia(false);
    }
  };

  // Paso 2: guarda. Cada origen se guarda completo o no se guarda.
  const confirmarCopia = async () => {
    setProcesandoCopia(true);
    setErrorCopia("");

    const fallidos = [];

    let copiados = 0;

    for (const item of planCopia) {
      const { crear, actualizar } =
        elegidosDe(item);

      const cantidad =
        crear.length + actualizar.length;

      if (cantidad === 0) continue;

      try {
        await guardarCambiosGastos(
          item.origen.id,
          {
            crear,
            actualizar,
          }
        );

        copiados += cantidad;
      } catch (error) {
        fallidos.push(
          `${item.origen.nombre} (${
            error.message || "error"
          })`
        );
      }
    }

    await cargarResumen();

    setProcesandoCopia(false);

    if (fallidos.length > 0) {
      setPasoCopia("elegir");

      setErrorCopia(
        `No se pudo copiar en: ${fallidos.join(
          ", "
        )}. Los demás orígenes sí se copiaron; podés volver a intentar y los gastos no se duplican.`
      );

      return;
    }

    setModalCopia(false);

    setAvisoCopia(
      `Se copiaron ${copiados} gasto${
        copiados === 1 ? "" : "s"
      } de ${
        nombresMeses[mesOrigen - 1]
      } ${anioOrigen}.`
    );
  };

  // Lo elegido de un origen: gastos nuevos y gastos a actualizar (el
  // que ya estaba conserva si estaba pagado).
  const elegidosDe = (item) => {
    const elegidos = item.pares.filter(
      (par, indice) =>
        !par.yaEsta &&
        elegidasCopia.has(`${item.origen.id}:${indice}`)
    );

    return {
      crear: elegidos
        .filter((par) => !par.existente)
        .map((par) => par.copia),

      actualizar: elegidos
        .filter((par) => par.existente)
        .map((par) => ({
          id: par.existente.id,
          ...par.copia,
          pagado: par.existente.pagado === true,
        })),
    };
  };

  // Elegir/quitar en la lista de un origen sin tocar los demás.
  const cambiarElegidasOrigen = (origenId, nuevas) => {
    const prefijo = `${origenId}:`;

    setElegidasCopia(
      new Set([
        ...[...elegidasCopia].filter(
          (clave) => !clave.startsWith(prefijo)
        ),
        ...[...nuevas].filter((clave) =>
          clave.startsWith(prefijo)
        ),
      ])
    );
  };

  const itemsCopiaDe = (item) =>
    item.pares.map(
      ({ copia, existente, yaEsta }, indice) => ({
        clave: `${item.origen.id}:${indice}`,
        descripcion: copia.descripcion,
        monto: copia.monto,
        detalle: copia.cuotaActual
          ? `Cuota ${copia.cuotaActual}/${copia.cuotasTotales}`
          : null,
        bloqueado: yaEsta,
        nota: yaEsta
          ? "Ya está en este mes: no se duplica"
          : existente
            ? "Actualiza al que ya está cargado con ese nombre"
            : null,
      })
    );

  const totalPlanCopia = planCopia.reduce(
    (suma, item) => {
      const { crear, actualizar } =
        elegidosDe(item);

      return (
        suma + crear.length + actualizar.length
      );
    },
    0
  );

  // Ingresos y balance del mes (0 si el servidor aún no los envía)
  const totalIngresos =
    resumen?.totalIngresos ?? 0;

  // Lo ahorrado en pesos se aparta del disponible (un retiro lo devuelve)
  const ahorroMesPesos =
    resumen?.ahorros?.mes?.ARS ?? 0;

  const ahorroMesDolares =
    resumen?.ahorros?.mes?.USD ?? 0;

  // Pesos del mes usados para comprar dólares (salen del disponible)
  const pesosCompraMes =
    resumen?.ahorros?.pesosCompraMes ?? 0;

  // Todo lo apartado en pesos este mes: ahorro en pesos + compras de US$
  const apartadoMesPesos =
    ahorroMesPesos + pesosCompraMes;

  const acumuladoAhorro =
    resumen?.ahorros?.acumulado ?? {
      ARS: 0,
      USD: 0,
    };

  // "Este mes: +$270.000 · −US$ 200,00" (solo las monedas que se movieron)
  const conSigno = (valor, moneda) =>
    `${valor > 0 ? "+" : ""}${formatearMonto(
      valor,
      moneda
    )}`;

  const movimientosAhorroMes = [
    ahorroMesPesos !== 0 &&
      conSigno(ahorroMesPesos, "ARS"),
    ahorroMesDolares !== 0 &&
      conSigno(ahorroMesDolares, "USD"),
  ].filter(Boolean);

  const textoAhorroMes =
    movimientosAhorroMes.length > 0
      ? `Este mes: ${movimientosAhorroMes.join(" · ")}`
      : "Sin movimientos este mes";

  // Gastos ya pagados y lo que falta pagar del mes
  const totalPagado =
    resumen?.totalPagado ?? 0;

  const totalPendiente =
    (resumen?.totalGeneral ?? 0) - totalPagado;

  const balance =
    totalIngresos -
    (resumen?.totalGeneral ?? 0) -
    apartadoMesPesos;

  // "Te quedan $ X" cuenta hasta el monto al abrir el mes
  const balanceAnimado = useContarHasta(
    Math.abs(balance),
    2000
  );

  // =========================
  // NAVEGACIÓN ENTRE MESES
  // =========================

  const mesAnterior = () => {
    if (mes === 1) {
      irAMes(anio - 1, 12);

      return;
    }

    irAMes(anio, mes - 1);
  };

  const mesSiguiente = () => {
    if (mes === 12) {
      irAMes(anio + 1, 1);

      return;
    }

    irAMes(anio, mes + 1);
  };

  // =========================
  // MODAL
  // =========================

  const abrirModal = () => {
    setNuevoOrigen("");
    setErrorOrigen("");
    setModalAbierto(true);
  };

  const cerrarModal = () => {
    if (guardandoOrigen) {
      return;
    }

    setModalAbierto(false);
    setNuevoOrigen("");
    setErrorOrigen("");
  };

  // =========================
  // CREAR ORIGEN
  // =========================

  const handleCrearOrigen = async (event) => {
    event.preventDefault();

    const nombre = nuevoOrigen.trim();

    if (!nombre) {
      setErrorOrigen(
        "Ingresá un nombre para el origen"
      );

      return;
    }

    try {
      setGuardandoOrigen(true);
      setErrorOrigen("");

      await crearOrigen(nombre);

      setNuevoOrigen("");
      setModalAbierto(false);

      await cargarResumen();
    } catch (error) {
      setErrorOrigen(error.message);
    } finally {
      setGuardandoOrigen(false);
    }
  };

  return (
    <main className="dashboard">

{/* HEADER */}

<header className="dashboard-header">

  <h1>
    {usuario?.familiaDe
      ? `Gastos de la familia de ${usuario.familiaDe}`
      : "Mis gastos"}
  </h1>

  <div className="usuario-header">

    <Link
      to={`/administrar?anio=${anio}&mes=${mes}`}
      className="boton-cuenta"
    >
      Orígenes y categorías
    </Link>

    <BotonTema />

    <MenuAcciones
      className="usuario-nombre"
      etiqueta={
        <>
          {usuario?.nombre || "Mi cuenta"}
          <span aria-hidden="true">▾</span>
        </>
      }
      ariaLabel="Opciones de la cuenta"
      opciones={[
        {
          texto: "👪 Familia",
          to: "/administrar",
        },
        {
          texto: bajandoCopia
            ? "Preparando la copia..."
            : "💾 Descargar copia de seguridad",
          onClick: bajarCopiaSeguridad,
          disabled: bajandoCopia,
        },
        {
          texto: "Cerrar sesión",
          onClick: handleCerrarSesion,
          peligro: true,
        },
        {
          texto: "Salir de todos los dispositivos",
          onClick: () => setConfirmarCerrarTodos(true),
          peligro: true,
        },
      ]}
    />

  </div>

</header>


      {/* PERÍODO */}

      <div className="barra-periodo">

        <section className="periodo">

          <button
            type="button"
            onClick={mesAnterior}
            className="boton-periodo"
            aria-label="Mes anterior"
          >
            ‹
          </button>

          <h2>
            {nombresMeses[mes - 1]} {anio}
          </h2>

          <button
            type="button"
            onClick={mesSiguiente}
            className="boton-periodo"
            aria-label="Mes siguiente"
          >
            ›
          </button>

        </section>

        {resumen && (
          <div className="acciones-rapidas">

            <button
              type="button"
              className="boton-agregar boton-gasto-rapido"
              onClick={() =>
                setModalGastoRapido(true)
              }
            >
              + Gasto rápido
            </button>

          </div>
        )}

      </div>


      {/* GASTO RÁPIDO */}

      {resumen && (
        <>

          {/* En el celular, siempre a mano */}
          <button
            type="button"
            className="boton-flotante"
            onClick={() =>
              setModalGastoRapido(true)
            }
            aria-label="Cargar gasto rápido"
          >
            +
          </button>

        </>
      )}


      {/* CARGANDO */}

      {cargando && (
        <p className="mensaje">
          Cargando gastos...
        </p>
      )}


      {/* INSTALAR LA APP (celular, desde la segunda visita) */}

      <TarjetaInstalar />


      {/* AVISO DE COPIA */}

      {avisoCopia && (
        <p className="aviso-copia">
          {avisoCopia}
        </p>
      )}


      {/* AVISO DE EXPORTAR */}

      {avisoExportar.texto && (
        <p
          className={
            avisoExportar.error
              ? "mensaje error"
              : "aviso-copia"
          }
        >
          {avisoExportar.texto}
        </p>
      )}


      {/* ERROR */}

      {error && (
        <p className="mensaje error">
          {error}
        </p>
      )}


      {/* DASHBOARD */}

      {!cargando && !error && resumen && (
        <>

          {/* TOTAL GENERAL */}

          <section
            className={
              balance < 0
                ? "mes-balance negativo"
                : "mes-balance"
            }
          >

            <p className="mes-balance-titulo">
              {balance < 0
                ? "Te pasaste por"
                : "Te quedan"}
            </p>

            <strong className="mes-balance-monto">
              <span aria-hidden="true">
                {formatearDinero(balanceAnimado)}
              </span>

              {/* los lectores de pantalla leen el valor final */}
              <span className="solo-lectores">
                {formatearDinero(Math.abs(balance))}
              </span>
            </strong>

            <p className="mes-balance-base">
              {balance < 0 && totalIngresos <= 0
                ? `Todavía no cargaste ingresos y entre gastos y ahorro salieron ${formatearDinero(
                    -balance
                  )}`
                : balance < 0
                ? `Entraron ${formatearDinero(
                    totalIngresos
                  )} y entre gastos y ahorro salieron ${formatearDinero(
                    totalIngresos - balance
                  )}`
                : totalIngresos > 0
                ? `de ${formatearDinero(
                    totalIngresos
                  )} que entraron este mes`
                : "Todavía no cargaste ingresos este mes"}
            </p>

            <BarraReparto
              className="barra-mes"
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
                {
                  clave: "ahorro",
                  etiqueta: "Ahorro",
                  monto: apartadoMesPesos,
                  // "Incluye $ 142.000 en dólares (+US$ 100,00)"
                  detalle:
                    pesosCompraMes > 0
                      ? `Incluye ${formatearDinero(
                          pesosCompraMes
                        )} en dólares${
                          ahorroMesDolares !== 0
                            ? ` (${conSigno(
                                ahorroMesDolares,
                                "USD"
                              )})`
                            : ""
                        }`
                      : ahorroMesDolares !== 0
                        ? `${conSigno(
                            ahorroMesDolares,
                            "USD"
                          )} en dólares`
                        : "",
                },
                {
                  clave: "libre",
                  etiqueta: "Te queda",
                  monto: balance,
                },
              ]}
            />

          </section>


          {/* PRÓXIMOS VENCIMIENTOS (lo que falta pagar) */}

          {(() => {
            const pendientes = resumen.origenes
              .filter(
                (origen) =>
                  origen.vencimiento &&
                  origen.total >
                    (origen.pagado ?? 0)
              )
              .sort((a, b) =>
                a.vencimiento.localeCompare(
                  b.vencimiento
                )
              );

            if (pendientes.length === 0) {
              return null;
            }

            return (
              <section className="vencimientos">

                <h3>
                  Próximos vencimientos
                </h3>

                <ul>
                  {pendientes.map((origen) => (
                    <li key={origen.id}>
                      <button
                        type="button"
                        className={
                          vencimientoUrgente(
                            origen.vencimiento
                          )
                            ? "vencimiento-item urgente"
                            : "vencimiento-item"
                        }
                        {...alAcercarse(() =>
                          precargarOrigen(origen.id, anio, mes)
                        )}
                        onClick={() =>
                          navigate(
                            `/origen/${origen.id}?anio=${anio}&mes=${mes}`
                          )
                        }
                      >
                        <span className="vencimiento-dia">
                          <b>
                            {partesFecha(origen.vencimiento).dia}
                          </b>
                          {partesFecha(origen.vencimiento).mes}
                        </span>

                        <span className="vencimiento-origen">
                          {origen.nombre}
                        </span>

                        <span className="vencimiento-fecha">
                          {textoDiasHasta(
                            origen.vencimiento
                          )}
                        </span>

                        <strong className="vencimiento-monto">
                          {formatearDinero(
                            origen.total -
                              (origen.pagado ?? 0)
                          )}
                        </strong>
                      </button>
                    </li>
                  ))}
                </ul>

              </section>
            );
          })()}


          {/* RESUMEN POR ORIGEN */}

          <section className="resumen">

            <div className="resumen-header">

              <h3>
                Resumen
              </h3>

              <div className="resumen-acciones">

                {resumen.origenes.length > 0 && (

                  <button
                    type="button"
                    className="boton-secundario"
                    onClick={
                      abrirModalCopia
                    }
                  >
                    Copiar de otro mes
                  </button>

                )}

                {resumen.origenes.length > 0 && (

                  <button
                    type="button"
                    className="boton-secundario"
                    onClick={exportarMes}
                    disabled={exportando}
                  >
                    {exportando
                      ? "Exportando..."
                      : "Exportar a Excel"}
                  </button>

                )}

                <button
                  type="button"
                  className="boton-agregar"
                  onClick={abrirModal}
                >
                  + Agregar
                </button>

              </div>

            </div>


            <div className="origenes">

              {resumen.origenes.length === 0 ? (

                <p className="sin-datos">
                  Todavía no hay orígenes de gasto.
                </p>

              ) : (

                resumen.origenes.map(
                  (origen) => (

                    <button
                      type="button"
                      key={origen.id}
                      className="origen-card"
                      {...alAcercarse(() =>
                        precargarOrigen(origen.id, anio, mes)
                      )}
                      onClick={() =>
                        navigate(
                          `/origen/${origen.id}?anio=${anio}&mes=${mes}`
                        )
                      }
                    >

                      <div>

                        <span className="origen-nombre">
                          {origen.nombre}
                        </span>

                        <small
                          className={
                            origen.total > origen.pagado
                              ? "origen-pendiente"
                              : origen.total > 0
                                ? "origen-pagado"
                                : ""
                          }
                        >
                          {origen.total > origen.pagado
                            ? `Falta pagar ${formatearDinero(
                                origen.total -
                                  (origen.pagado ?? 0)
                              )}`
                            : origen.total > 0
                              ? "✓ Todo pagado"
                              : "Ver movimientos"}
                        </small>

                        {origen.vencimiento &&
                          origen.total > origen.pagado && (
                            <small
                              className={
                                vencimientoUrgente(
                                  origen.vencimiento
                                )
                                  ? "origen-vencimiento urgente"
                                  : "origen-vencimiento"
                              }
                            >
                              {textoVencimiento(
                                origen.vencimiento
                              )}
                            </small>
                          )}

                      </div>


                      <div className="origen-total">

                        <strong>
                          {formatearDinero(
                            origen.total
                          )}
                        </strong>

                        <span>
                          ›
                        </span>

                      </div>

                    </button>

                  )
                )

              )}

            </div>

          </section>


          {/* ACCESO A INGRESOS Y AHORROS */}

          <div className="origenes origenes-extra">

          <button
            type="button"
            className="origen-card ingresos-card"
            {...alAcercarse(() =>
              precargarIngresos(anio, mes)
            )}
            onClick={() =>
              navigate(
                `/ingresos?anio=${anio}&mes=${mes}`
              )
            }
          >

            <div>

              <span className="origen-nombre">
                Ingresos
              </span>

              <small>
                Ver y cargar lo que entra
              </small>

            </div>

            <div className="origen-total">

              <strong>
                {formatearDinero(
                  totalIngresos
                )}
              </strong>

              <span>
                ›
              </span>

            </div>

          </button>


          {/* ACCESO A AHORROS */}

          <button
            type="button"
            className="origen-card ahorros-card"
            {...alAcercarse(() =>
              precargarAhorros(anio, mes)
            )}
            onClick={() =>
              navigate(
                `/ahorros?anio=${anio}&mes=${mes}`
              )
            }
          >

            <div>

              <span className="origen-nombre">
                Ahorros
              </span>

              <small>
                {textoAhorroMes}
              </small>

            </div>

            <div className="origen-total">

              <strong className="ahorros-totales-card">
                <small className="ahorros-etiqueta">
                  Total ahorrado
                </small>

                {formatearDinero(
                  acumuladoAhorro.ARS
                )}

                {acumuladoAhorro.USD !== 0 && (
                  <span className="ahorros-usd">
                    {formatearMonto(
                      acumuladoAhorro.USD,
                      "USD"
                    )}
                  </span>
                )}
              </strong>

              <span>
                ›
              </span>

            </div>

          </button>

          </div>


          {/* EVOLUCIÓN DE LOS ÚLTIMOS 6 MESES */}

          {evolucion &&
            evolucion.periodo.anio === anio &&
            evolucion.periodo.mes === mes && (
              <EvolucionGastos
                // Se vuelve a montar si pasa de no tener gastos a
                // tenerlos, así las barras nuevas se animan.
                key={`${anio}-${mes}-${evolucion.meses.some(
                  (fila) => fila.total > 0
                )}`}
                evolucion={evolucion}
                nombresMeses={nombresMeses}
                formatearDinero={formatearDinero}
              />
            )}


          {/* TARJETAS CONTRA EL MES ANTERIOR */}

          {"tarjetas" in resumen && (
            <ComparativaTarjetas
              tarjetas={resumen.tarjetas}
              periodo={`${nombresMeses[mes - 1]} ${anio}`}
              nombresMeses={nombresMeses}
              formatearDinero={formatearDinero}
              enlaceAdministrar={`/administrar?anio=${anio}&mes=${mes}`}
            />
          )}


          {/* SUSCRIPCIONES (cobros que se repiten cada mes) */}

          {suscripciones &&
            suscripciones.periodo.anio === anio &&
            suscripciones.periodo.mes === mes && (
              <Suscripciones
                datos={suscripciones}
                formatearDinero={formatearDinero}
              />
            )}


          {/* GASTOS POR CATEGORÍA */}

          <GastosPorCategoria
            categorias={resumen.categorias}
            totalGeneral={resumen.totalGeneral}
            mesAnterior={resumen.mesAnterior}
            nombreMesAnterior={
              resumen.mesAnterior
                ? nombresMeses[
                    resumen.mesAnterior.mes - 1
                  ].toLowerCase()
                : ""
            }
            periodo={`${nombresMeses[mes - 1]} ${anio}`}
            formatearDinero={formatearDinero}
          />


          {/* CUOTAS PENDIENTES */}

          <CuotasPendientes
            cuotas={resumen.cuotasPendientes}
            periodo={`${nombresMeses[mes - 1]} ${anio}`}
            nombresMeses={nombresMeses}
            formatearDinero={formatearDinero}
          />

        </>
      )}


      {/* CERRAR SESIÓN EN TODOS LOS DISPOSITIVOS */}

      {confirmarCerrarTodos && (
        <CerrarSesionTodos
          onCerrado={() =>
            navigate("/login", {
              replace: true,
            })
          }
          onCancelar={() =>
            setConfirmarCerrarTodos(false)
          }
        />
      )}


      {/* MODAL GASTO RÁPIDO */}

      {modalGastoRapido && resumen && (
        <GastoRapido
          origenes={resumen.origenes}
          anio={anio}
          mes={mes}
          onGuardado={({ mensaje, cerrar }) => {
            setAvisoCopia(mensaje);

            if (cerrar) {
              setModalGastoRapido(false);
            }

            cargarResumen();
          }}
          onCerrar={() =>
            setModalGastoRapido(false)
          }
        />
      )}


      {/* MODAL NUEVO ORIGEN */}

      {modalAbierto && (

        <div className="modal-overlay">

          <div className="modal">

            <div className="modal-header">

              <div>

                <span className="modal-label">
                  Nuevo origen
                </span>

                <h2>
                  Agregar origen de gastos
                </h2>

              </div>


              <button
                type="button"
                className="modal-cerrar"
                onClick={cerrarModal}
              >
                ×
              </button>

            </div>


            <form
              onSubmit={handleCrearOrigen}
            >

              <label
                htmlFor="nombreOrigen"
                className="campo-label"
              >
                Nombre
              </label>


              <input
                id="nombreOrigen"
                type="text"
                className="campo-input"
                placeholder="Ej: Banco BBVA"
                value={nuevoOrigen}
                autoFocus
                onChange={(event) =>
                  setNuevoOrigen(
                    event.target.value
                  )
                }
              />


              {errorOrigen && (

                <p className="modal-error">
                  {errorOrigen}
                </p>

              )}


              <div className="modal-acciones">

                <button
                  type="button"
                  className="boton-cancelar"
                  onClick={cerrarModal}
                  disabled={guardandoOrigen}
                >
                  Cancelar
                </button>


                <button
                  type="submit"
                  className="boton-guardar"
                  disabled={guardandoOrigen}
                >

                  {guardandoOrigen
                    ? "Guardando..."
                    : "Guardar"
                  }

                </button>

              </div>

            </form>

          </div>

        </div>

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
                    : "Revisá antes de copiar"}
                </h2>

              </div>

              <button
                type="button"
                className="modal-cerrar"
                onClick={cerrarModalCopia}
              >
                ×
              </button>

            </div>


            {pasoCopia === "elegir" ? (

              <form onSubmit={revisarCopia}>

                <p className="modal-ayuda">
                  Se traen los gastos de{" "}
                  <strong>todos tus orígenes</strong>{" "}
                  del mes elegido, a{" "}
                  {nombresMeses[mes - 1]} {anio}.
                  Si ya hay un gasto con la misma
                  descripción, se actualiza con
                  los datos del mes elegido; las
                  cuotas que ya están no se
                  duplican. Antes de guardar elegís
                  si copiar todo o solo algunos.
                </p>

                <div className="fila-selectores">

                  <div>

                    <label
                      htmlFor="mesOrigenCopia"
                      className="campo-label"
                    >
                      Mes
                    </label>

                    <select
                      id="mesOrigenCopia"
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
                      htmlFor="anioOrigenCopia"
                      className="campo-label"
                    >
                      Año
                    </label>

                    <select
                      id="anioOrigenCopia"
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
                    onClick={cerrarModalCopia}
                    disabled={procesandoCopia}
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    className="boton-guardar"
                    disabled={procesandoCopia}
                  >
                    {procesandoCopia
                      ? "Revisando..."
                      : "Revisar"}
                  </button>

                </div>

              </form>

            ) : (

              <>

                <p className="modal-ayuda">
                  Desde {nombresMeses[mesOrigen - 1]}{" "}
                  {anioOrigen} hacia{" "}
                  {nombresMeses[mes - 1]} {anio}:
                </p>

                <ul className="copia-lista">

                  {planCopia.map((item) => {
                    const { crear, actualizar } =
                      elegidosDe(item);

                    const yaEstan = item.pares.filter(
                      (par) => par.yaEsta
                    ).length;

                    return (

                    <li key={item.origen.id}>

                      <strong>
                        {item.origen.nombre}
                      </strong>

                      <span>
                        {crear.length} nuevo
                        {crear.length === 1
                          ? ""
                          : "s"}
                        {actualizar.length > 0 &&
                          ` · ${
                            actualizar.length
                          } a actualizar`}
                        {yaEstan > 0 &&
                          ` · ${yaEstan} cuota${
                            yaEstan === 1
                              ? " ya está"
                              : "s ya están"
                          } en este mes`}
                        {item.cuotasFinalizadas >
                          0 &&
                          ` · ${
                            item.cuotasFinalizadas
                          } cuota${
                            item.cuotasFinalizadas ===
                            1
                              ? ""
                              : "s"
                          } terminada${
                            item.cuotasFinalizadas ===
                            1
                              ? ""
                              : "s"
                          } sin copiar`}
                      </span>

                      {item.pares.length > 0 && (

                        <details className="copia-detalle">

                          <summary>
                            Elegir cuáles
                          </summary>

                          <ElegirGastos
                            items={itemsCopiaDe(item)}
                            elegidos={elegidasCopia}
                            onCambiar={(nuevas) =>
                              cambiarElegidasOrigen(
                                item.origen.id,
                                nuevas
                              )
                            }
                            disabled={procesandoCopia}
                          />

                        </details>

                      )}

                    </li>

                    );
                  })}

                </ul>


                {errorCopia && (
                  <p className="modal-error">
                    {errorCopia}
                  </p>
                )}


                <div className="modal-acciones">

                  <button
                    type="button"
                    className="boton-cancelar"
                    onClick={() =>
                      setPasoCopia("elegir")
                    }
                    disabled={procesandoCopia}
                  >
                    Volver
                  </button>

                  <button
                    type="button"
                    className="boton-guardar"
                    onClick={confirmarCopia}
                    disabled={
                      procesandoCopia ||
                      totalPlanCopia === 0
                    }
                  >
                    {procesandoCopia
                      ? "Copiando..."
                      : `Copiar ${totalPlanCopia} gasto${
                          totalPlanCopia === 1
                            ? ""
                            : "s"
                        }`}
                  </button>

                </div>

              </>

            )}

          </div>

        </div>

      )}

      <PiePagina />

    </main>
  );
};

export default Dashboard;