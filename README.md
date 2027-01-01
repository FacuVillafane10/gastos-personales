# Control de Gastos Personales

Aplicación web para llevar las finanzas personales mes a mes: gastos por tarjeta o cuenta, cuotas, gastos fijos, ingresos y ahorros en pesos y dólares. Permite **importar el resumen PDF de la tarjeta de crédito** y carga los consumos automáticamente.

**Demo:** https://gastos-personales-phi-kohl.vercel.app

> El backend corre en el plan gratuito de Render: si estuvo inactivo, la primera carga puede tardar unos 30 segundos.

![Mis gastos: cuánto queda del mes, la barra que reparte lo pagado, lo que falta pagar, el ahorro y lo que queda, y los próximos vencimientos](docs/dashboard.jpg)

![La app en el celular: Mis gastos en modo claro, el detalle de una tarjeta y Mis gastos en modo oscuro](docs/celular.jpg)

| ¿En qué se va la plata? y cuotas pendientes | Movimientos de una tarjeta |
|---|---|
| ![Gastos por categoría y cuotas pendientes](docs/graficos.jpg) | ![Movimientos de una tarjeta con lo pagado y lo que falta pagar](docs/movimientos.jpg) |

![Portada pública para quien todavía no tiene cuenta](docs/portada.jpg)

<sub>Capturas hechas con una cuenta de demostración y datos inventados.</sub>

## Funcionalidades

- **Dashboard mensual**: cuánto queda del mes, con una barra que reparte lo que entró en pagado, falta pagar, ahorro y lo que queda; gráfico de los últimos 6 meses (con cuotas y gastos fijos separados), gráfico por categoría, cuotas pendientes y próximos vencimientos.
- **Presupuesto por categoría**: un tope mensual por categoría (en Administrar). La barra de la categoría en Mis gastos avisa al llegar al 80 % y al pasarse.
- **Gastos en dólares**: el botón "USD" de cada gasto permite cargar el importe en dólares y la cotización; los pesos se calculan solos y todos los totales siguen sumando pesos. Se sugiere la última cotización usada.
- **Exportar a Excel** (.xlsx): todo el mes o un origen; los gastos en dólares suman las columnas Monto USD y Cotización.
- **Quién cargó cada gasto**: en las cuentas compartidas, cada gasto muestra quién lo cargó y quién lo editó por última vez, y la papelera quién lo borró.
- **Papelera**: los gastos borrados se guardan 30 días y se restauran desde Administrar; los orígenes eliminados también se pueden restaurar.
- **Movimientos por origen** (cada tarjeta o cuenta): alta y edición en tabla, buscador, filtros, tilde de "pagado" y navegación entre meses.
- **Importación de resúmenes PDF** de tarjetas (Visa, Mastercard, Naranja X). El PDF se procesa en el navegador con pdf.js; se detectan consumos, cuotas, vencimiento y titulares adicionales, y el total se controla contra el del resumen.
- **Reglas de importación**: renombran y categorizan automáticamente las descripciones que se repiten, y sugieren la categoría según el historial.
- **Cuotas**: al cargar una compra en cuotas, las cuotas restantes se generan solas en los meses siguientes.
- **Gastos fijos**: los gastos marcados como fijos se cargan solos al abrir cada mes. Si el gasto está en dólares, se carga cada mes con la cotización del último mes cargado.
- **Ingresos y ahorros** en ARS y USD, con depósitos, retiros y compra de dólares, y **metas de ahorro** (objetivo con monto y mes, barra de avance y cuánto guardar por mes para llegar).
- **Ingreso con Google**: no hay contraseñas; la cuenta se crea la primera vez que entrás con Google.
- **Familias**: el titular invita por mail a otras personas y todos ven y cargan los mismos gastos. Una persona puede estar en varias familias y elige cuál usar en Administrar. Cada familia ve solo sus datos.
- **Diseño adaptable**: en el celular las tablas pasan a tarjetas y la barra de guardado queda fija. Modo claro por defecto y oscuro automático según el dispositivo.
- **Portada pública** con capturas de la app para quien todavía no tiene cuenta.

## Tecnologías

| Parte | Stack |
|---|---|
| Frontend | React 19, React Router, Vite, pdf.js |
| Backend | Node.js, Express 5, arquitectura en capas (rutas → controladores → servicios → repositorios) |
| Base de datos | PostgreSQL (Neon en producción) |
| Seguridad | Google Identity Services (token verificado en el servidor), JWT en cookie httpOnly, Helmet, CORS |
| Despliegue | Vercel (frontend) y Render (API), con despliegue automático desde `main` |

En producción, Vercel reenvía `/api/*` hacia Render ([Client/vercel.json](Client/vercel.json)). Así la cookie de sesión queda en el mismo dominio que la app y funciona también en Safari/iPhone, que bloquea las cookies de terceros.

## Estructura

```
Client/                 Frontend (React + Vite)
  src/pages/            Pantallas (Dashboard, Movimientos, Ingresos, Ahorros, Administrar, login…)
  src/components/       Componentes reutilizables
  src/utils/resumenes/  Lectura de resúmenes PDF de tarjetas
  src/services/api.js   Cliente HTTP de la API
Server/                 Backend (Express)
  src/routes/           Endpoints /api/*
  src/controllers/      Manejo de la petición y la respuesta
  src/services/         Reglas de negocio y validaciones
  src/repositories/     Consultas SQL
  src/database/         Conexión, esquema y migraciones automáticas
```

## Cómo correrlo en local

Requisitos: Node.js 20 o superior y PostgreSQL.

**1. Base de datos**

```bash
createdb gastos_personales
psql -d gastos_personales -f Server/src/database/schema.sql
```

Las tablas más nuevas (vencimientos, gastos fijos, reglas, ahorros, metas de ahorro) las crea el servidor al arrancar.

**2. Backend**

```bash
cd Server
npm install
cp src/.env.example .env   # completar los valores
npm run dev                 # http://localhost:3000
```

Variables principales de `Server/.env`:

| Variable | Descripción |
|---|---|
| `DATABASE_URL` | Cadena de conexión de PostgreSQL, por ejemplo `postgresql://usuario:clave@localhost:5432/gastos_personales` |
| `JWT_SECRET` | Texto largo y aleatorio para firmar las sesiones |
| `CLIENT_URL` | URL del frontend, para CORS (`http://localhost:5173`) |
| `GOOGLE_CLIENT_ID` | Opcional: ID de cliente OAuth (Web) de Google. Por defecto se usa el de la app, que está en el código porque es público |

**3. Frontend**

```bash
cd Client
npm install
cp src/.env.example .env   # VITE_API_URL=http://localhost:3000/api y VITE_GOOGLE_CLIENT_ID
npm run dev                 # http://localhost:5173
```

**4. Pruebas**

```bash
cd Server
npm test
```

Las pruebas de aislamiento de datos (`Server/src/pruebas`) confirman que ninguna cuenta ni familia ve ni cambia datos de otra. Usan una base PostgreSQL local y descartable, que borran y vuelven a crear: solo corren si está `PRUEBA_DATABASE_URL`, que tiene que apuntar a `localhost` y a una base con "prueba" o "test" en el nombre. En el CI las corre una base de GitHub Actions; en tu compu:

```bash
createdb gastos_prueba
PRUEBA_DATABASE_URL=postgresql://usuario:clave@localhost:5432/gastos_prueba npm test
```

## Autor

**Facundo Villafañe**, Córdoba, Argentina. [GitHub](https://github.com/FacuVillafane10)
