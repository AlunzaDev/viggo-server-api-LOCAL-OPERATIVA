# Arquitectura del código de OPERATIVO

Las reglas de negocio no dependen de Express ni de Prisma. Esta guía describe la organización del servidor operativo local, después de separar servicios, puertos y policies. Las excepciones se revisan y documentan antes de introducir nuevas dependencias.

El contrato HTTP y el flujo para documentar endpoints se describen en [la guía OpenAPI](./guia-openapi.md).
Para nombres de código, contratos y archivos, consulta [la convención de nombres](./convencion-nombres.md).

## Capas

```text
presentation -> application -> domain <- infrastructure
      |                                      ^
      +--------- arma las dependencias ------+
```

| Carpeta | Qué va | Qué no va |
|---|---|---|
| `domain/entities`, `domain/dtos`, `domain/constants` | Entidades, validación de entrada (`XDto.create(body)` devuelve `[error, dto]`) y constantes del dominio. | Express, Prisma, disco, configuración concreta. |
| `domain/datasources`, `domain/repositories` | Contratos abstractos de acceso a datos y transacciones. | Implementaciones y consultas SQL. |
| `domain/ports` | Contratos técnicos que necesitan los casos de uso, sin depender de una librería o transporte concreto. | Adaptadores concretos. |
| `domain/policies/<módulo>` | Cálculos, validaciones y decisiones puras de negocio. | Consultas a repositorios, reloj propio, configuración, red o estado mutable. |
| `domain/errors` | `CustomError` y errores de dominio. | Respuestas HTTP y dependencias técnicas. |
| `application/services/<módulo>` | Casos de uso, coordinación de repositorios, aplicación de policies, schedulers y efectos a través de contratos. | `req`/`res`, Prisma, adaptadores concretos, builders de presentation. |
| `infrastructure/datasources` | Consultas Prisma/SQL, persistencia, bloqueos, transacciones y mapeo de filas. | Nuevas decisiones de negocio independientes de domain. |
| `infrastructure/repositories` | Implementaciones de repositorios; delegación al datasource. | Orquestación de casos de uso. |
| `infrastructure/auth`, `admin`, `installation`, `parking`, `remote-support`, `logging` | Implementaciones técnicas: bcrypt/JWT, HTTP hacia ADMIN, cifrado, gateways de dispositivos, MeshCentral y escritura de logs. | Imports de application o presentation. |
| `presentation/routes/<módulo>` | Rutas, middlewares HTTP y controllers que traducen la entrada/salida y llaman a dependencias inyectadas. | Acceso directo a Prisma o construcción de servicios en controllers. |
| `presentation/sockets` | Servidor Socket.IO, registro y sesiones de dispositivos, transporte de comandos y eventos. | Dependencias desde las capas internas hacia el socket concreto. |
| `presentation/dependencies` | Composición de datasources, repositorios, adaptadores, servicios, schedulers y controllers. | Nuevas reglas de negocio. |
| `presentation/helpers/error.service.ts` | Traducción de errores a respuestas de Express. | Casos de uso. |
| `presentation/middlewares`, `presentation/helpers` | Autenticación, permisos, alcance del proyecto y utilidades del transporte HTTP. | Consultas directas a Prisma o casos de uso independientes. |
| `config`, `data` | Variables operativas y plugins técnicos; conexión PostgreSQL/Prisma. | Dependencias de application o presentation. |

### Validación de entrada

Cada DTO de `domain/dtos/<módulo>/` es un esquema zod (`XSchema`) con su tipo (`XDto = z.infer<typeof XSchema>`); los helpers comunes están en `domain/dtos/shared/zod.ts`. Las rutas conectan `validate({ params, query, body })` después de la autenticación; si falla responde 400 `VALIDATION_ERROR` con `details.fields`. El controlador recibe los datos ya validados y no vuelve a validar.

## Services, policies y ports

- Un service obtiene datos por contratos del dominio, decide cuándo evaluar una policy y coordina operaciones persistentes o externas. También controla los efectos de los schedulers: temporizadores, lotes, reintentos y presupuesto de ejecución.
- Una policy recibe los datos, configuración, zona horaria y tiempo que necesita como argumentos. No accede por sí misma a repositorios ni al reloj del sistema. Las policies actuales cubren tickets, tarifas, acceso de pensiones, acceso operativo, caja y retención.
- Un port expresa una capacidad requerida por application. Por ejemplo, `PasswordHasher`, `TokenSigner`, `AdminHttpClient`, `InstallationTokenCipher`, `BarrierGateway` y `DeviceBindingPublisher` declaran contratos; sus adaptadores se eligen al componer las dependencias. Los contratos de soporte remoto están en `domain/ports/remote-support`.

La mayoría de los repositorios solo delega al datasource. Se mantienen para que application dependa de contratos del dominio. Una decisión pura va en una policy; la coordinación de datos y efectos, en el service. Los datasources mantienen las garantías transaccionales necesarias: por ejemplo, la policy de antipassback también se utiliza al persistir el movimiento bajo bloqueo.

## Qué se puede importar

`npm run lint` aplica las fronteras mediante `architecture/layer-imports`, `no-restricted-imports` y `no-restricted-syntax` en `eslint.config.mjs`.

| Capa | Qué se puede importar | Qué no se puede importar |
|---|---|---|
| `domain` | Su propia capa y `@alunzadev/viggo-contracts` (contratos y funciones compartidos existentes). | Application, infrastructure, presentation, config, data, generated y cualquier otro paquete externo o módulo nativo de Node. |
| `application` | Su propia capa, domain, el contrato compartido, `crypto`/`node:crypto` y la excepción nominal de `envs` descrita abajo. | Infrastructure, presentation, data, generated, otros módulos de config y cualquier otro paquete externo. Esto incluye Express, Prisma, `pg`, Socket.IO, Multer, bcrypt y JWT, también sus subrutas. |
| `infrastructure` | Su propia capa, domain, config, data, generated y librerías técnicas necesarias. | Application y presentation. |
| `config`, `data` | Config, data, domain, infrastructure, generated y dependencias técnicas necesarias. | Application y presentation. |
| `presentation` | Application, domain, infrastructure y configuración para manejar transportes y componer dependencias. | Los controllers no importan data, generated, infrastructure, builders de `presentation/dependencies`, Prisma ni `pg`. |
| `tests` | Las capas y paquetes necesarios para la prueba. | No introducir excepciones en código productivo para facilitar una prueba. |

Las fronteras locales se comprueban resolviendo la ruta relativa al archivo que importa o reexporta. Así `domain/datasources/config` y `application/services/config` no se confunden con la capa `src/config`. Las restricciones de paquetes en domain y application son listas de permisos, no listas de librerías prohibidas que se puedan eludir mediante una subruta.

En las capas internas y los controllers se usan imports estáticos: `import()` dinámico, `require()`, `import =` e `import()` usado como tipo no están permitidos. En presentation/dependencies se conserva el import dinámico necesario para Socket.IO. Estas reglas verifican dependencias declaradas; no sustituyen la revisión de pureza de las policies, las transacciones, la construcción de objetos o los efectos en runtime.

### Excepciones de configuración en application

Solo se permite importar el símbolo `envs` mediante `allowImportNames: ["envs"]`, desde `../../../config` o `../../../config/plugins/envs.plugin`, en archivos `src/application/services/<módulo>/*.ts`. Ambos accesos llegan a la misma configuración; no se permiten imports de namespace, por defecto, de solo efectos, reexports, plugins técnicos ni plantillas. Se conservan las rutas actuales para no cambiar la carga de configuración de #29A.

| Consumidor (`application/services/`) | Variables utilizadas | Motivo |
|---|---|---|
| `auth/auth.service.ts` (import directo de `envs.plugin`) | `OFFLINE_LOGIN_MAX_AGE_DAYS`, `ADMINISTRATIVO_API_URL` | Vigencia offline y destino del login central. |
| `config/config-sync.service.ts` | `ADMINISTRATIVO_API_URL` | Destino y registro del origen de la sincronización de configuración. |
| `config/config-sync.scheduler.ts` | `AUTO_CONFIG_SYNC_ENABLED`, `AUTO_CONFIG_SYNC_INTERVAL_MS`, `AUTO_CONFIG_SYNC_START_DELAY_MS` | Habilitación y temporización del polling. |
| `heartbeat/heartbeat-snapshot.service.ts` | `ADMINISTRATIVO_API_URL` | Destino del envío del snapshot. |
| `installation/installation-identity.service.ts` | `INSTALLATION_ID`, `ADMINISTRATIVO_API_URL` | Identidad operativa y destino de rotación de tokens. |
| `installation/installation-link.service.ts` | `APP_ENV`, `PROJECT_ID`, `ADMINISTRATIVO_API_URL`, `WEB_SERVICE_URL` | Vinculación según entorno y dirección del servicio local/central. |
| `mobile/mobile-command.service.ts` | `ADMINISTRATIVO_API_URL` | Destino de consultas de comandos. |
| `mobile/mobile-command.scheduler.ts` | `MOBILE_COMMANDS_SYNC_ENABLED`, `MOBILE_COMMANDS_SYNC_INTERVAL_MS`, `MOBILE_COMMANDS_SYNC_START_DELAY_MS` | Habilitación y temporización del polling de comandos. |
| `monthly-flush/monthly-flush-scheduler.service.ts` | `MONTHLY_FLUSH_SCHEDULER_INTERVAL_MS` | Periodicidad del scheduler de cierre mensual. |
| `outbox/outbox-publisher.service.ts` | `INSTALLATION_ID`, `ADMINISTRATIVO_API_URL` | Identidad de respaldo y destino de envío de eventos. |
| `outbox/outbox.scheduler.ts` | `OUTBOX_SYNC_ENABLED`, `OUTBOX_SYNC_INTERVAL_MS`, `OUTBOX_RETENTION_DAYS` | Habilitación, periodicidad y retención de eventos enviados. |
| `payments/cash-ticket-payment.service.ts` | `PAYMENT_CURRENCY` | Moneda del pago local. |

No se amplía esta excepción a los plugins de JWT, bcrypt ni a otros archivos de configuración. El plan de retención local ya se calcula en el builder con los valores `RETENTION_LOCAL_OPERATION_DAYS`, `RETENTION_LOCAL_AUDIT_DAYS` y `RETENTION_COMMAND_RECEIPTS_DAYS` y se inyecta en el scheduler; no necesita una excepción adicional. Las nuevas policies no deben leer `envs`.

### Otras excepciones y particularidades existentes

- `@alunzadev/viggo-contracts` se utiliza en domain y application para tipos, constantes y cálculos compartidos con ADMIN. El paquete común no se modifica aquí.
- Application conserva `node:crypto` en `installation-identity.service.ts` (UUID y HMAC) y `ticket.service.ts` (folio), y `crypto` en `module-device-binding.helpers.ts` (token aleatorio). Son primitivas existentes de generación/identidad, no adaptadores JWT ni bcrypt. Su comportamiento y formato se conservan; no se usan desde policies.
- `src/app.ts` es el arranque del proceso: llama a los builders de schedulers, inicia el servidor, los temporizadores y el publisher compartido de heartbeat. `presentation/server.ts` administra la conexión de la base y su cierre porque ese es su propósito.
- `InstallationIdentityService` se configura desde `InstallationServiceFactory`. `HeartbeatSnapshotPublisher.shared` conserva una única cola compartida; `buildModuloService` le entrega los consumidores y el arranque activa su temporizador. Los builders de logs operativos y cierre mensual conservan sus instancias compartidas.
- Los controllers de salud y usuarios locales son lecturas simples sobre repositorios inyectados. No importan Prisma. `ParkingRateRoutes` conserva handlers HTTP que llaman al servicio construido por su builder; no se reestructura el enrutamiento en este cierre.
- Los middlewares HTTP y los componentes Socket.IO pueden usar el plugin JWT para verificar el transporte. El middleware de logging CSV obtiene el escritor técnico de forma perezosa; no se inicia el archivo ni su temporizador al construir la ruta. `DeviceSocketService` crea sus colaboradores privados de registro, runtime y eventos de acceso dentro de la misma capa de transporte; sus repositorios y servicios operativos se resuelven a través de builders. No se trasladan estos componentes a application.

## El camino de una petición real

Ejemplo: `POST /api/auth/login-correo`.

1. `AppRoutes` monta `AuthRoutes` bajo `/api/auth`. La ruta `/login-correo` se registra con `AuthController.loginCorreo`, construido por `buildAuthController()`.
2. `presentation/dependencies/auth.dependencies.ts` obtiene los repositorios de autenticación y perfil de permisos, inyecta `passwordHasher`, `tokenSigner` y `adminHttpClient` en `AuthService`, y entrega el servicio al controller.
3. El controller valida `LoginCorreoDto.create(req.body)`. Si es válido, llama a `AuthService.loginCorreo(correo, password, app)`.
4. `application/services/auth/auth.service.ts` obtiene el usuario local con `AuthRepository.findByCorreo`, coordina el login central mediante `AdminHttpClient` y la alternativa offline existente. Utiliza `PasswordHasher` al comprobar la contraseña local, las reglas de `operative-access-policy.ts` para las validaciones de acceso y permisos, y `TokenSigner` al emitir la sesión local cuando corresponde.
5. `AuthRepositoryImpl` delega en `AuthPostgresDatasource`, que consulta PostgreSQL mediante el cliente Prisma. Los resultados vuelven por los contratos del dominio. El controller devuelve el resultado exitoso con HTTP 200.

Los errores que llegan al `catch` se traducen con `ErrorService.handleApiError` al contrato común (`ok`, `message`, `error`, `code`, `statusCode`, `details`). Los errores inesperados se registran y devuelven un 500 genérico. Después de las rutas, el servidor registra el fallback de `/api`, conserva el 404 no API y registra el middleware global de errores. Las respuestas manuales tempranas aún conservan su formato anterior.

## Composición en `presentation/dependencies`

- `repositories.dependencies.ts` elige las implementaciones de repositorios, datasources y transaction runners. En reportes locales inyecta también el datasource de instalación en el datasource de reportes, por su contrato de lectura.
- Los builders de cada módulo ensamblan sus servicios y controllers. Por ejemplo, `buildTicketService` inyecta los repositorios, cálculo de tarifa, firmador, gateway de barrera y logs; `buildPensionPassService` ensambla también el mapper y el servicio de acceso; `buildLocalUserController` recibe su repositorio desde el builder de autenticación.
- `technical.dependencies.ts` conecta `BarrierGateway` y `DeviceBindingPublisher` con funciones concretas de Socket.IO a través de import dinámico. El adaptador `infrastructure/parking/socket-device-gateway.ts` no importa presentation. `SocketServerPlugin` obtiene `DeviceSocketService` mediante `buildDeviceSocketService` cuando lo necesita, evitando el ciclo de inicialización con `ModuloService`.
- `InstallationServiceFactory` configura las dependencias compartidas de identidad; `buildLocalProjectScopeMiddleware` construye el middleware con `LocalInstallationService`.
- Los builders de configuración, comandos móviles, outbox, retención y cierre mensual construyen los schedulers. La retención recibe su plan ya calculado, y el outbox comparte el repositorio construido con su callback de purga dentro de una instancia del scheduler.

## Registros (logger)

Todo registro pasa por `logger` (`src/config/plugins/logger.plugin.ts`): `logger.debug`, `info`, `warn` y `error`, con fecha y nivel. `LOG_LEVEL` (por defecto `info`) decide desde qué nivel se escribe, y las llaves sensibles de los objetos (`password`, `token`, `secret`, `authorization`, `cookie` y similares) salen como `[oculto]`. ESLint prohíbe `console` en `src` fuera del logger. application puede importar `logger` de config, igual que `envs`.

## Campos desconocidos en el body

`validate({ body })` responde 400 (`VALIDATION_ERROR` o el `errorCode` de la ruta) con "Campos no permitidos: x" cuando el cuerpo trae un campo que el esquema no declara (los que llegan como `undefined` no cuentan). Un esquema `z.looseObject` los acepta a propósito, como los comandos heredados de tickets.

Rutas que los descartan en lugar de rechazarlos (`unknownBody: "ignore"`):

| Ruta | Por qué |
|---|---|
| `POST /api/tickets`, `PATCH /api/tickets/:id` | Rutas heredadas que usan dispositivos con versiones distintas de cliente. |
| `POST /api/pension-pass/open-barrier-with-pension-pass` | La usa la app móvil, que se actualiza a su propio ritmo. |

## Dónde va cada archivo

| Tipo de archivo | Va en |
|---|---|
| Una regla de negocio sin efectos | `domain/policies/<módulo>/<tema>-policy.ts` |
| Una prueba de policy | `tests/unit/policies/<módulo>/<tema>-policy.test.ts` |
| Una entidad, constante o validación de entrada | `domain/entities/<módulo>/`, `domain/constants/` o `domain/dtos/<módulo>/` |
| Un contrato de lectura, escritura o transacción | `domain/repositories/<módulo>/` o `domain/datasources/<módulo>/` |
| Un contrato para una dependencia externa | `domain/ports/<tema>/` |
| Un caso de uso, mapper de aplicación o scheduler | `application/services/<módulo>/` |
| Una consulta SQL/Prisma o mapper de persistencia | `infrastructure/datasources/<módulo>/` |
| Una implementación de repositorio | `infrastructure/repositories/<módulo>/` |
| Un adaptador de HTTP, autenticación, cifrado o dispositivos | `infrastructure/<tema>/`, con su contrato en domain |
| Una ruta, controller o middleware HTTP | `presentation/routes/<módulo>/` o `presentation/middlewares/` |
| Una sesión, registro o handler de Socket.IO | `presentation/sockets/` |
| La traducción de errores a Express | `presentation/helpers/error.service.ts` |
| La construcción de dependencias | `presentation/dependencies/` |
| Una prueba arquitectónica | `tests/unit/architecture.test.ts` |
| Una prueba de persistencia o del contrato de una ruta | `tests/integration/` |

## Módulo nuevo: lista de verificación

1. Definir entidades y DTOs en domain, con sus validaciones.
2. Definir los contratos de repositorio y datasource cuando se requiere persistencia y los ports para dependencias externas.
3. Implementar los contratos en infrastructure, sin imports de application ni presentation.
4. Extraer decisiones puras a policies y añadir pruebas deterministas, incluidos los límites y errores. El tiempo y los datos externos se pasan como argumentos.
5. Crear el service en application con dependencias inyectadas y sin adaptadores concretos. No importar nuevos símbolos de config sin revisar la excepción.
6. Crear rutas, controller y middlewares en presentation. Mantener los contratos HTTP y Socket.IO existentes.
7. Ensamblar el módulo en `presentation/dependencies`; construir los schedulers allí y arrancarlos en el punto de entrada si corresponde.
8. Añadir pruebas unitarias y de integración con PostgreSQL de pruebas para casos de uso, transacciones y permisos. No cambiar aserciones existentes para hacer pasar un refactor.
9. Ejecutar `npm run check`, `npm test` y `git diff --check` (niveles y reglas en [pruebas.md](pruebas.md)). No silenciar lint ni cambiar el formato de errores, Zod u OpenAPI para resolver una frontera de capa.
