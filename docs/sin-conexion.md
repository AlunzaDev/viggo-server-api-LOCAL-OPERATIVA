# Operar sin conexión con la nube

OPERATIVO (la PC de cada estacionamiento) sigue cobrando y abriendo barreras aunque no haya internet. La nube (ADMINISTRATIVO) es la dueña de usuarios y configuración y guarda el historial, pero la operación del día no depende de ella. Este documento explica qué sigue funcionando, qué no, cómo se pone al día cuando vuelve la conexión y cómo revisarlo.

## Qué funciona y qué no

| Funciona sin nube | Necesita la nube |
|---|---|
| Entradas, salidas y tickets | Login de un usuario que no ha entrado en línea en los últimos días (ver abajo) |
| Cobro en efectivo, turnos, movimientos y cortes de caja | Cambios de usuarios, permisos, módulos, pensiones y Pension Pass hechos en ADMINISTRATIVO (llegan con la siguiente sincronización) |
| Pensionados y Pension Pass ya sincronizados | Correos de cuenta: `forgot-password` y `resend-validation-email` responden 503 |
| Tarifas locales (se envían a la nube después) | Vincular la instalación a un proyecto y reiniciarla |
| Reportes locales | Comandos de la app móvil y versión deseada de las expendedoras |

Todo lo que se hace sin nube queda en Postgres local y se envía después; nada se pierde por estar desconectado.

## Login sin conexión

El login (`POST /api/auth/login-correo` y `/login-telefono`) siempre intenta primero contra ADMINISTRATIVO. Si la nube responde, se usa su respuesta y se guarda la copia local del usuario con la fecha de esa validación (`usuarios.last_cloud_check_at`).

Si la nube no responde (sin conexión, error 5xx o instalación sin vincular), se valida contra la copia local:

1. El usuario tiene que existir en la PC y la contraseña coincidir con la copia local. Si no, 401 *"El servidor central no está disponible y no hay una sesión local válida"*.
2. El usuario tiene que haber entrado en línea al menos una vez en esta PC. Si nunca lo hizo, 403 *"Este usuario aún no tiene una validación reciente"*.
3. Esa última entrada en línea no puede tener más de `OFFLINE_LOGIN_MAX_AGE_DAYS` días (7 por default, entre 1 y 30). Si es más vieja, 403 *"La validación local expiró. Conecta con internet para renovar el acceso."*
4. El usuario debe seguir activo y con perfil del Web Operativo en la copia local.

Cada login sin conexión queda en el log como `Offline login granted`.

Ojo: la sincronización automática actualiza usuarios y contraseñas en la PC, pero **no renueva** el plazo de login sin conexión; solo un login en línea lo renueva. Un usuario recién dado de alta en ADMINISTRATIVO tiene que entrar una vez con internet antes de poder entrar sin él.

Si la nube sí responde y rechaza la contraseña (401) o el acceso (403), no se intenta la copia local. El límite de intentos fallidos del login (`AUTH_LOGIN_*`) aplica igual con o sin conexión.

## Cola de eventos hacia la nube (outbox)

Cada alta o cambio en tickets, pagos, sesiones de cobro en efectivo, turnos, movimientos y cortes de caja, movimientos de pensionados y tarifas se registra en `outbox_events` dentro de la misma transacción, con triggers de Postgres. Si el cambio se guarda, su evento también.

El envío (`OUTBOX_SYNC_ENABLED`, cada `OUTBOX_SYNC_INTERVAL_MS`, 5 s por default) manda los eventos **en orden** a `POST /api/sync/events`:

- **Sin conexión, timeout (10 s), 5xx, 401, 403, 408 o 429:** el evento se queda a la cabeza de la cola y se reintenta con espera creciente (1 s, 2 s, 4 s... hasta 5 min), sin límite de intentos. Los demás esperan detrás para no desordenarse.
- **Otro 4xx (la nube rechaza el evento):** se marca `rejected:` en `last_error`, se reintenta cada hora y **no detiene** la cola.
- **Enviado:** se marca `sent_at`. Los enviados se borran después de `OUTBOX_RETENTION_DAYS` días (30 por default); los pendientes nunca se borran.

La nube ignora los eventos que ya tiene (mismo `eventId`), así que reenviar después de un corte o un reinicio no duplica nada. Sin instalación vinculada no se envía nada; los eventos esperan.

Mientras haya eventos pendientes no se puede reiniciar la instalación (409 `OUTBOX_PENDING`), para no perder cambios.

## Sincronización de usuarios y configuración

Cada `AUTO_CONFIG_SYNC_INTERVAL_MS` (2 min por default, primera vez 10 s después de arrancar) OPERATIVO pide a ADMINISTRATIVO dos snapshots del proyecto: configuración (proyecto, módulos, pensiones, Pension Pass) y accesos (usuarios y perfiles de permisos). Se aplican en una sola transacción con una validación de integridad; si algo falla, se revierte y queda la configuración anterior. Una versión ya aplicada no se vuelve a escribir.

Sin conexión la sincronización falla, se registra en la bitácora de sincronización y se reintenta en el siguiente intervalo; la PC sigue con la última configuración buscada. Un administrador puede forzarla con `POST /api/config/sync-now`.

Otras tareas que hablan con la nube simplemente fallan y se repiten solas, sin cola:

- Estado de los módulos (heartbeat hacia ADMINISTRATIVO): se manda el estado actual al cambiar algo o una vez por minuto; si falla, se reintenta a los 10 s. No se acumula historial.
- Versión deseada de las expendedoras (`RELEASES_SYNC_INTERVAL_MS`) y comandos de la app móvil (`MOBILE_COMMANDS_SYNC_ENABLED`, apagado por default).

## Correos de cuenta

OPERATIVO no manda correos: `POST /api/auth/forgot-password` y `/resend-validation-email` se reenvían a ADMINISTRATIVO. Sin conexión responden 503 *"Sin conexión con la nube; intenta más tarde."*; si la nube responde con un error 5xx, 502 con el mensaje de la nube.

## Cómo revisarlo

- `GET /api/health`: estado de la base, de la vinculación y de los dispositivos. No pregunta a la nube, así que sigue en 200 sin internet. En `localProject`, `lastSyncAt`, `lastSyncStatus` (`failed` si la última sincronización no pudo) y `lastSyncError` (por ejemplo *"La nube no esta disponible"*) muestran cómo fue la última sincronización.
- `GET /api/config/status` y `GET /api/config/sync-audits` (administradores): estado y bitácora de sincronizaciones.
- En `GET /api/health`, `outbox` incluye `pending` (cantidad de eventos pendientes), `oldestPendingAt` (fecha del pendiente más antiguo) y `lastSentAt` (fecha del último envío), con fechas en milisegundos desde epoch o `null`. Si no se pueden consultar los datos, `outbox` es `null`. Tener eventos pendientes no degrada la salud del servicio.
- Para revisar el detalle de los eventos pendientes uno por uno, directo en Postgres:

  ```sql
  select count(*) as pendientes, min(occurred_at) as mas_viejo
  from outbox_events where sent_at is null;

  -- Los que están esperando y por qué
  select event_type, attempts, next_attempt_at, last_error
  from outbox_events where sent_at is null and attempts > 0
  order by position limit 20;
  ```

- En el log: `[OPERATIVO auth] Offline login granted`, `[OPERATIVO sync] Automatic sync failed` y `[OPERATIVO outbox] Delivery failed`.

## Variables

| Variable | Default | Qué controla |
|---|---|---|
| `ADMINISTRATIVO_API_URL` | | Dirección de la nube |
| `OFFLINE_LOGIN_MAX_AGE_DAYS` | 7 (1 a 30) | Días que vale la última entrada en línea para entrar sin conexión |
| `OUTBOX_SYNC_ENABLED` | `true` | Envío de la cola de eventos |
| `OUTBOX_SYNC_INTERVAL_MS` | 5000 | Cada cuánto se revisa la cola |
| `OUTBOX_RETENTION_DAYS` | 30 | Días que se guardan los eventos ya enviados |
| `AUTO_CONFIG_SYNC_ENABLED` | `true` | Sincronización automática de configuración y accesos |
| `AUTO_CONFIG_SYNC_INTERVAL_MS` | 120000 | Cada cuánto se sincroniza |
| `AUTO_CONFIG_SYNC_START_DELAY_MS` | 10000 | Espera antes de la primera sincronización |
