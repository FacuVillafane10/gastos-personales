import { Link } from "react-router";

import PiePagina from "../components/PiePagina";
import BotonTema from "../components/BotonTema";
import "../styles/inicio.css";

// Política de privacidad pública (la pide Google para publicar el
// ingreso con Google). Para cambiar cómo contactar al responsable,
// editá CONTACTO.
const CONTACTO = {
  texto: "el perfil de GitHub del autor",
  enlace: "https://github.com/FacuVillafane10",
};

const ACTUALIZADA = "13 de diciembre de 2026";

const Privacidad = () => (
  <div className="inicio">

    <header className="inicio-barra">

      <Link to="/inicio" className="marca-app">
        Control de Gastos
      </Link>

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

    <main className="privacidad">

      <h1>Política de privacidad</h1>

      <p className="privacidad-fecha">
        Última actualización: {ACTUALIZADA}
      </p>

      <p>
        Control de Gastos es una app para anotar y ordenar los gastos
        personales o de una familia. Esta página explica qué datos
        guarda, para qué y cómo pedir que se borren.
      </p>

      <h2>Qué datos se guardan</h2>

      <ul>
        <li>
          <strong>Tu cuenta de Google:</strong> al ingresar con Google
          se guardan tu nombre, tu email y el identificador de tu cuenta
          de Google. No se guarda ninguna contraseña ni se accede a tu
          Gmail, tus contactos ni tus archivos.
        </li>
        <li>
          <strong>Lo que cargás:</strong> gastos, ingresos, ahorros,
          orígenes, categorías, reglas y gastos fijos.
        </li>
        <li>
          <strong>Tu familia:</strong> quiénes son miembros y los mails
          invitados que todavía no ingresaron.
        </li>
      </ul>

      <p>
        Los resúmenes en PDF se leen en tu navegador: el archivo no se
        sube al servidor, solo los gastos que decidís guardar.
      </p>

      <h2>Para qué se usan</h2>

      <p>
        Solo para que puedas usar la app: iniciar sesión, mostrarte tus
        gastos y compartirlos con las personas de tu familia. No se
        usan para publicidad.
      </p>

      <h2>Quién los ve</h2>

      <p>
        Tus datos los ven solo las personas de tu familia. Los
        miembros de una familia ven y pueden cambiar los gastos de esa
        familia, y ven el nombre y el email de los demás miembros. Los
        datos no se venden ni se comparten con otras empresas.
      </p>

      <h2>Dónde se guardan</h2>

      <p>
        La app está alojada en Vercel (la página) y Render (el
        servidor), y los datos se guardan en una base PostgreSQL de
        Neon. El ingreso lo verifica Google. Estos servicios procesan
        los datos solo para que la app funcione.
      </p>

      <h2>Cookies y datos en tu dispositivo</h2>

      <p>
        Se usa una cookie para mantener tu sesión iniciada. El
        navegador también recuerda algunas preferencias, como el modo
        claro u oscuro. No hay cookies de publicidad ni de seguimiento.
      </p>

      <h2>Borrar tus datos</h2>

      <p>
        Podés salir de una familia desde Administrar. Para pedir que se
        borre tu cuenta y todos tus datos, contactá al responsable de
        la app a través de{" "}
        <a
          href={CONTACTO.enlace}
          target="_blank"
          rel="noreferrer"
        >
          {CONTACTO.texto}
        </a>
        . También podés quitarle el acceso a la app desde la
        configuración de tu cuenta de Google.
      </p>

      <h2>Cambios</h2>

      <p>
        Si esta política cambia, se actualiza en esta página con la
        fecha de la última versión.
      </p>

    </main>

    <PiePagina />

  </div>
);

export default Privacidad;
