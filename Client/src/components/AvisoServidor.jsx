import { useSyncExternalStore } from "react";

import { seguimientoServidor } from "../utils/servidor";

// Aparece arriba de todo cuando algún pedido a la API tarda más de
// 5 segundos y se va solo cuando responde. El texto es genérico a
// propósito: a quien usa la app no le interesa el motivo.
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
          Esto puede demorar unos segundos. Aguardá, por favor…
        </p>
      )}
    </div>
  );
};

export default AvisoServidor;
