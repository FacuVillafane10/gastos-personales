import { useEffect, useRef } from "react";
import { Link } from "react-router";

import PiePagina from "../components/PiePagina";
import BotonTema from "../components/BotonTema";
import { useTema } from "../hooks/useTema";
import "../styles/inicio.css";

// Portada pública: qué es la app, con capturas reales (cuenta de prueba
// con datos inventados) y los accesos para entrar o crear una cuenta.

const funciones = [
  {
    clave: "vencimientos",
    titulo: "Lo que vence, primero",
    texto:
      "Cada tarjeta tiene su fecha de vencimiento, cargada a mano o sacada del resumen. La app te ordena qué pagar antes y, si faltan tres días o menos, te avisa en rojo.",
    ancho: 716,
    alto: 504,
  },
  {
    clave: "movimientos",
    titulo: "El resumen de la tarjeta, cargado solo",
    texto:
      "Subí el PDF del resumen y los gastos se cargan solos, con la categoría que les corresponde. Después marcás lo que vas pagando y ves cuánto falta.",
    ancho: 780,
    alto: 1688,
    celular: true,
  },
  {
    clave: "cuotas",
    titulo: "Las cuotas que ya comprometiste",
    texto:
      "Una compra en cuotas se reparte sola en los meses que siguen. Así sabés cuánto tenés comprometido y cuándo termina cada una.",
    ancho: 716,
    alto: 848,
  },
  {
    clave: "ahorros",
    titulo: "Ahorros en pesos y en dólares",
    texto:
      "Anotá depósitos, retiros y compras de dólares. Lo que apartás se descuenta de lo que te queda en el mes, para que el número sea real.",
    ancho: 716,
    alto: 748,
  },
];

// Muestra la captura clara u oscura según el modo del dispositivo.
// (sigue al tema elegido con el botón, no solo al del dispositivo)
const Captura = ({ nombre, alt, ancho, alto, prioridad = false }) => {
  const [tema] = useTema();

  return (
    <img
      src={`/portada/${nombre}-${tema}.jpg`}
      alt={alt}
      width={ancho}
      height={alto}
      loading={prioridad ? "eager" : "lazy"}
      decoding="async"
    />
  );
};

// Los bloques con data-aparecer se muestran al entrar en pantalla, cada
// vez que se baja hasta ellos: si el bloque sale por abajo (porque se
// volvió a subir), se oculta para animarse de nuevo; si sale por arriba
// (porque se siguió bajando), queda visible. Con "reducir movimiento" el
// CSS deja solo el fundido. Sin IntersectionObserver se ven directamente.
const useAparecerAlScrollear = (contenedorRef) => {
  useEffect(() => {
    const elementos =
      contenedorRef.current?.querySelectorAll("[data-aparecer]") ?? [];

    if (!("IntersectionObserver" in window)) {
      elementos.forEach((el) => el.classList.add("visible"));

      return undefined;
    }

    // aparece cuando ya entró un poco en pantalla
    const mostrar = new IntersectionObserver(
      (entradas) => {
        entradas.forEach((entrada) => {
          if (entrada.isIntersecting) {
            entrada.target.classList.add("visible");
          }
        });
      },
      { rootMargin: "0px 0px -12% 0px" }
    );

    // se oculta recién cuando salió del todo por abajo (se volvió a
    // subir), así al bajar se anima de nuevo
    const ocultar = new IntersectionObserver((entradas) => {
      entradas.forEach((entrada) => {
        if (
          !entrada.isIntersecting &&
          entrada.boundingClientRect.top > 0
        ) {
          entrada.target.classList.remove("visible");
        }
      });
    });

    elementos.forEach((el) => {
      mostrar.observe(el);
      ocultar.observe(el);
    });

    return () => {
      mostrar.disconnect();
      ocultar.disconnect();
    };
  }, [contenedorRef]);
};

const Inicio = () => {
  const paginaRef = useRef(null);

  useAparecerAlScrollear(paginaRef);

  return (
    <div className="inicio" ref={paginaRef}>

      <header className="inicio-barra">

        <p className="marca-app">
          Control de Gastos
        </p>

        <div className="inicio-barra-acciones">

          <BotonTema />

          <Link
            to="/login"
            className="inicio-entrar"
          >
            Iniciar sesión
          </Link>

        </div>

      </header>


      <main>

        {/* HERO */}

        <section className="inicio-hero">

          <div className="inicio-hero-texto">

            <h1>
              Cuánto te queda este mes, sin hacer cuentas.
            </h1>

            <p>
              Anotá lo que gastás con cada tarjeta y en efectivo.
              La app te dice qué pagaste, qué falta pagar y qué
              vence primero.
            </p>

            <div className="inicio-acciones">

              <Link
                to="/login"
                className="boton-agregar inicio-boton"
              >
                Empezar con Google
              </Link>

              <Link
                to="/login"
                className="boton-secundario inicio-boton"
              >
                Ya tengo cuenta
              </Link>

            </div>

            <p className="inicio-nota">
              Es gratis. Las capturas son de una cuenta de prueba
              con datos inventados.
            </p>

          </div>

          <div className="inicio-celular inicio-hero-imagen">
            <Captura
              nombre="inicio"
              alt="Pantalla Mis gastos: te quedan $ 378.822 de $ 1.740.000, con la barra que reparte lo pagado, lo que falta pagar, el ahorro y lo que queda, y los próximos vencimientos."
              ancho={780}
              alto={1688}
              prioridad
            />
          </div>

        </section>


        {/* QUÉ HACE */}

        <section
          className="inicio-funciones"
          aria-label="Qué podés hacer"
        >

          {funciones.map((funcion) => (

            // el texto y la captura aparecen por separado: en el celular
            // la captura queda debajo y se anima recién al llegar a ella
            <article
              key={funcion.clave}
              className="inicio-funcion"
            >

              <div
                className="inicio-funcion-texto"
                data-aparecer
              >

                <h2>{funcion.titulo}</h2>

                <p>{funcion.texto}</p>

              </div>

              <div
                className={
                  funcion.celular
                    ? "inicio-celular inicio-funcion-imagen"
                    : "inicio-recorte inicio-funcion-imagen"
                }
                data-aparecer
              >
                <Captura
                  nombre={funcion.clave}
                  alt={`Captura: ${funcion.titulo.toLowerCase()}`}
                  ancho={funcion.ancho}
                  alto={funcion.alto}
                />
              </div>

            </article>

          ))}

        </section>


        {/* CIERRE */}

        <section
          className="inicio-cierre"
          data-aparecer
        >

          <h2>
            Probala con el mes que estás viviendo.
          </h2>

          <Link
            to="/login"
            className="boton-agregar inicio-boton"
          >
            Empezar con Google
          </Link>

        </section>

      </main>

      <PiePagina />

    </div>
  );
};

export default Inicio;
