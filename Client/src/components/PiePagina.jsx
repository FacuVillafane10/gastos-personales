// Pie de página: nombre de la app, autor, enlace al código y a la
// política de privacidad.
import { Link } from "react-router";

import { BotonInstalar } from "./InstalarApp";

const PiePagina = () => (
  <footer className="pie-pagina">

    <p className="marca-app">
      Control de Gastos
    </p>

    <p className="pie-autor">
      Hecho por{" "}
      <a
        href="https://github.com/FacuVillafane10"
        target="_blank"
        rel="noreferrer"
      >
        Facundo Villafañe
      </a>
      {" "}en {new Date().getFullYear()}.{" "}
      <a
        href="https://github.com/FacuVillafane10/gastos-personales"
        target="_blank"
        rel="noreferrer"
      >
        Ver el código en GitHub
      </a>
      .{" "}
      <Link to="/privacidad">
        Privacidad
      </Link>
    </p>

    <BotonInstalar />

  </footer>
);

export default PiePagina;
