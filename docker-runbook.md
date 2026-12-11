# Viggo Operativo API Docker

## Objetivo

Levantar por estacionamiento:

- PostgreSQL 17 (solo accesible desde la misma maquina).
- Migraciones de base de datos (se aplican solas antes de arrancar la API).
- API Operativa.
- Respaldos automaticos con `pg_dump`.

La Web Operativa se levanta aparte desde `viggo-web-OPERATIVA`.

El servidor funciona sin internet: la operacion se guarda en Postgres y los eventos
pendientes (outbox) se envian a ADMINISTRATIVO cuando vuelve la conexion.

## Preparacion

Desde `viggo-server-api-OPERATIVA`:

```bash
copy .env.docker.example .env.docker
```

Editar `.env.docker`.

Valores obligatorios:

- `POSTGRES_PASSWORD` (antes del primer arranque; se usa al crear la base)
- `JWT_SEED`
- `INSTALLATION_SECRET_KEY`
- `ADMINISTRATIVO_API_URL`

## Levantar API

```bash
docker compose --env-file .env.docker up -d --build
```

El servicio `migrate` aplica las migraciones pendientes y termina; la API solo arranca si
las migraciones terminaron bien.

## Ver estado

```bash
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker logs -f backend
```

Healthchecks:

- API y base de datos: `http://localhost:8081/api/health`
- Devices: `http://localhost:8081/api/health/devices`

## Levantar Web Operativa

Desde `viggo-web-OPERATIVA`:

```bash
copy .env.docker.example .env.docker
docker compose --env-file .env.docker up -d --build
```

Web:

- `http://localhost:3004`

## Backups

El contenedor `postgres-backup` genera un `pg_dump` (formato custom) en:

```text
viggo-server-api-OPERATIVA/backups/postgres/viggo_operativo-AAAAMMDD-HHMMSS.dump
```

Por default:

- frecuencia: 1 hora (`BACKUP_INTERVAL_SECONDS`);
- retencion: 14 dias (`BACKUP_RETENTION_DAYS`).

Un respaldo fallido nunca reemplaza a uno bueno (se escribe primero a un `.tmp`).

## Restaurar backup

Detener la API antes de restaurar:

```bash
docker compose --env-file .env.docker stop backend
```

Restaurar (reemplaza el contenido de la base):

```bash
docker compose --env-file .env.docker cp backups/postgres/NOMBRE.dump postgres:/tmp/restore.dump
docker compose --env-file .env.docker exec postgres pg_restore --clean --if-exists -U viggo -d viggo_operativo /tmp/restore.dump
```

Volver a levantar API:

```bash
docker compose --env-file .env.docker start backend
```

## Notas

- Postgres se expone solo en `127.0.0.1:5435`.
- API y Postgres reinician con `restart: unless-stopped`.
- Los eventos ya enviados a la nube se borran despues de `OUTBOX_RETENTION_DAYS` (30 por default).
- Para produccion, usar secretos reales y no subir `.env.docker`.

## Imagen unica de OPERATIVO

La imagen `ghcr.io/alunzadev/viggo-operativo` incluye API, migraciones y Web Operativa.
El script de arranque aplica `prisma migrate deploy` antes de iniciar la API; un fallo de
migracion impide que el contenedor arranque.

Para publicar una version nueva, primero actualiza `package.json` y autentica GitHub CLI.
El script se niega a sobrescribir una version ya publicada:

```bash
./scripts/publish-operativo-image.sh
```

En la PC del estacionamiento, inicia sesion una vez con un token de GHCR de solo lectura
(`read:packages`, de una cuenta de servicio de AlunzaDev, no de una persona). La sesion se
guarda en `docker-config/` dentro de la carpeta del deploy, porque el servicio `updater` la
necesita para descargar versiones nuevas y la monta en modo solo lectura:

```bash
echo "$GHCR_READ_TOKEN" | docker --config ./docker-config login ghcr.io -u USUARIO --password-stdin
DOCKER_CONFIG=./docker-config docker compose -f docker-compose.operativo.yml pull
```

Si `docker login` guarda la sesion en el llavero del sistema (`credsStore`), el contenedor
no la ve: revisa que `docker-config/config.json` tenga la entrada `auths` de `ghcr.io`.

Configura `.env` con los secretos de la instalacion y el digest exacto publicado:

```dotenv
VIGGO_OPERATIVO_IMAGE=ghcr.io/alunzadev/viggo-operativo@sha256:DIGEST
POSTGRES_PASSWORD=CLAVE_SEGURA
VIGGO_DEPLOY_DIR=/ruta/absoluta/a/viggo-operativo
```

Luego instala o actualiza los tres servicios:

```bash
docker compose -f docker-compose.operativo.yml up -d
```

La API y la web comparten `${VIGGO_OPERATIVO_PORT:-8081}`. Los datos de PostgreSQL,
los uploads, los logs y los respaldos permanecen fuera del contenedor reemplazable.

## Actualizacion automatica

El servicio `updater` consulta cada minuto la version deseada. Antes de reemplazar
`operativo`, crea `backups/postgres/pre-update-*.dump`, descarga la imagen por digest y
espera hasta cinco minutos a que la version nueva responda. Si no responde, restaura la
referencia anterior y bloquea ese digest.

`updater` monta la carpeta del deploy dos veces: en `/deploy` y en la misma ruta que tiene
en el host (`VIGGO_DEPLOY_DIR`), porque `docker compose` resuelve el `env_file` y las rutas
relativas contra esa ruta. En Docker Desktop para Windows, usa la forma
`/run/desktop/mnt/host/c/...` en `VIGGO_DEPLOY_DIR`.

El estado queda en `update-state.json` y el resultado pendiente de registrar en
`update-result.json`, ambos dentro de `VIGGO_DEPLOY_DIR`. Para desbloquear un digest,
deten el servicio `updater`, elimina únicamente su entrada de `failedDigests` en
`update-state.json` y vuelve a iniciar el servicio. No borres el respaldo previo hasta
confirmar que la instalacion funciona correctamente.
