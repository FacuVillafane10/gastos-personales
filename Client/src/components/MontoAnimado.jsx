import { useContarHasta } from "../hooks/useContarHasta";

// Un número que cuenta hasta su valor. Los lectores de pantalla leen
// directamente el valor final.
const MontoAnimado = ({
  valor,
  formatear,
  activo = true,
  retraso = 0,
  duracion = 900,
  className,
}) => {
  const mostrado = useContarHasta(valor, duracion, {
    activo,
    retraso,
  });

  return (
    <span className={className}>
      <span aria-hidden="true">
        {formatear(mostrado)}
      </span>
      <span className="solo-lectores">
        {formatear(valor)}
      </span>
    </span>
  );
};

export default MontoAnimado;
