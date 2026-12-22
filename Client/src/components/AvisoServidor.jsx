import { useSyncExternalStore } from "react";

import { seguimientoServidor } from "../utils/servidor";

// Aparece arriba de todo cuando algún pedido a la API tarda más de
// 5 segundos (casi siempre, el servidor de Render despertándose) y se
// va solo cuando responde.
const AvisoServidor = () => {
  const lento = useSyncExternalStore(
    seguimientoServidor.suscribir,
    seguimientoServidor.hayPedidosLentos
  );

  return (
    <div
      className="aviso-servidor-zona"
      role="status"
      aria-live="polite"
    >
      {lento && (
        <p className="aviso-servidor">
          <span
            className="aviso-servidor-punto"
            aria-hidden="true"
          />
          Despertando el servidor, puede tardar un minuto…
        </p>
      )}
    </div>
  );
};

export default AvisoServidor;
