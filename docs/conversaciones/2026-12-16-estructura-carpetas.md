# Conversación: estructura de carpetas del repo (2026-12-16)

## Usuario
tiene su propia carpeta ?

## Claude
No me queda claro a qué te referís con "tiene". Esto es lo que hay hoy en el repo `gastos-personales`:

- `Client/`: front en React con Vite, con `src/` (components, pages, hooks, services, styles, utils) y `public/`.
- `Server/`: back en Node, con `src/` dividido en controllers, services, repositories, routes, middlewares, database y utils.
- `docs/`: solo las capturas (`.jpg`) que usa el README.

Si preguntabas por algo puntual, como Google login, familias, el resumen de tarjetas, los gastos fijos o los scripts SQL, no tiene carpeta propia. Cada uno está repartido por capas:

- **Back:** un archivo por capa, por ejemplo `familia.controller.js`, `familia.service.js` y `familia.repository.js`.
- **Front:** componentes y páginas sueltos.
- **SQL:** los scripts de migración están en `Server/src/database/scripts/`. Hoy hay uno solo, `2026-12-login-google.sql`.

¿Qué querías que tuviera su carpeta? Si me decís, lo reorganizo.
