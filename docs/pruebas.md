# Pruebas

Cómo se prueba esta API y qué se corre antes de cada commit. Base: la guía de pruebas de API del equipo; lo que aquí se define manda dentro de este proyecto.

## Niveles

| Nivel | Qué cubre | Dónde |
|---|---|---|
| Unitarias | policies, DTOs, middlewares y servicios con repositorios falsos | `tests/unit` |
| Con PostgreSQL real | datasources, transacciones y rutas HTTP montadas en un `express()` de prueba | `tests/integration` |
| Contrato | cada respuesta de las pruebas HTTP se valida contra el OpenAPI publicado (`fetchContract`), y `tests/unit/openapi.test.ts` comprueba que toda ruta del router esté documentada con el acceso que de verdad exige | dentro de `npm test` |
| Permisos | `tests/integration/permission-matrix.test.ts`: cada ruta del inventario, llamada sin credenciales y como cada rol, contra el acceso que declara | dentro de `npm test` |
| Punta a punta | comparar respuestas y datos guardados contra una copia de producción | una vez por epic, solo si el cambio toca el cálculo o guardado de datos críticos |

Las unitarias de reglas puras viven en `tests/unit/policies/<módulo>`. Las llamadas a ADMINISTRATIVO y al hardware (barrera, POS) siempre van con dobles.

## Comandos

```bash
npm run check        # genera el cliente de Prisma, typecheck de la app y de tests, y ESLint
npm test             # unitarias + PostgreSQL real + contrato + matriz de permisos
npx vitest run tests/unit                  # solo unitarias (no necesitan base)
npx vitest run tests/integration/<archivo> # un archivo
```

`npm test` necesita `.env.test` (copiar `.env.test.example`). La base tiene que llamarse `*_test`; si no, `tests/setup/global-setup.ts` se niega a correr. Antes de la corrida aplica las migraciones pendientes (`prisma migrate deploy`, sin borrar nada). La base de pruebas del `docker-compose` se publica en `127.0.0.1:5438`.

Para levantarla:

```bash
docker compose up -d postgres   # crea viggo_operativo y viggo_operativo_test la primera vez
cp .env.test.example .env.test
npm test
```

El puerto 5438 evita chocar con otros Postgres de la máquina (ADMIN usa 5434). Si está ocupado, se cambia con `POSTGRES_PORT` y en la URL de `.env.test`. Si el volumen se creó antes de existir `docker/postgres/init/`, la base de pruebas no existe: `docker exec viggo-operativo-postgres createdb -U viggo viggo_operativo_test`.

Los archivos corren uno a la vez (`fileParallelism: false`) porque comparten la base; cada prueba crea sus filas con ids aleatorios y las borra al terminar.

## Matriz de permisos

La matriz no tiene lista de rutas propia: toma el inventario de `routeInventory(AppRoutes.routes)`, el mismo que usa el contrato OpenAPI. Una ruta nueva entra sola a la matriz.

Crea un proyecto, un perfil con todos los módulos de `OPERATIVE_WEB`, un usuario por rol y un ADMIN con un perfil sin módulos. La instalación vinculada se reemplaza por ese proyecto (`vi.mock` de `buildLocalProjectScopeMiddleware`) para no depender del estado de la instalación. Comprueba que:

- sin credenciales, toda ruta con sesión responde 401 y toda ruta de sincronización 401 o 503 (instalación sin vincular);
- PENSION y CLIENT reciben 403 en todo el Web Operativo, y ADMIN y SUPER reciben exactamente lo que declara cada ruta;
- los módulos del perfil se exigen (SUPER no los necesita).

Las rutas con efectos fuera de la petición (reiniciar la instalación, ejecutar el vaciado mensual, sincronizar con la nube y soporte remoto) solo se prueban en sus rechazos; nunca se llaman con un usuario permitido.

## Por qué asserts y no instantáneas

La guía base propone instantáneas por rol. Aquí se usan asserts explícitos (`toEqual` sobre status, mensaje y campos) porque:

- los ids son UUID y las fechas son reales; una instantánea necesitaría reemplazarlos por marcadores y aun así cambiaría con cada dato nuevo de la semilla;
- el contrato OpenAPI ya revisa la forma de cada respuesta, y la matriz revisa la tabla rol x ruta, que es lo que cubrirían `api-lecturas` y `api-permisos`;
- un assert dice qué se espera y por qué falla; una instantánea grande tiende a actualizarse sin leerla.

Si un cambio modifica una respuesta a propósito, se actualiza el assert y se explica en el commit.

## Reglas

- Ninguna prueba toca producción ni manda correos reales. En desarrollo, `MAILER_REDIRECT_TO` siempre puesto.
- Una prueba que falla al azar se arregla en la causa, no con reintentos ni esperas.
- Al arreglar un bug, primero la prueba que lo reproduce.
- En el reporte de cada cambio se pegan los números reales de la corrida.
- Ninguna prueba llama a la nube real ni a la barrera.