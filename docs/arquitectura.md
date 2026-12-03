# Arquitectura del código

Cómo se organiza `src/` y qué va en cada capa. Aplica igual en ADMINISTRATIVO y OPERATIVO. Si algo no encaja en estas reglas, se discute y se documenta aquí antes de hacer una excepción.

## Capas

```text
routes → controller → service → repository → datasource → PostgreSQL
                         ↑            ↑            ↑
                      domain (entidades, DTOs, contratos abstractos, errores)
```

| Carpeta | Qué va | Qué **no** va |
|---|---|---|
| `domain/entities`, `domain/dtos` | Entidades y validación de entrada (`XDto.create(body) → [error, dto]`). | Express, Prisma, `fs`, variables de entorno. |
| `domain/datasources`, `domain/repositories` | Contratos abstractos: qué datos se leen y escriben, con tipos del dominio. | Implementaciones. |
| `domain/errors`, `domain/helpers` | `CustomError` y utilidades puras (por ejemplo `isUuid`). | — |
| `infrastructure/datasources` | Implementación con Prisma/SQL de cada datasource. Convierte filas en entidades. | Reglas de negocio; imports de `presentation/`. |
| `infrastructure/repositories` | Implementación del repositorio: delega en el datasource. | Lógica (ver "Repositorios"). |
| `presentation/services` | **Toda** la lógica de negocio: reglas, validaciones de estado, orquestación de repositorios. Lanza `CustomError`. | `req`/`res`, Prisma, `PostgresDatabase`. |
| `presentation/routes/<módulo>/*.controller.ts` | HTTP: lee el request, arma el DTO, llama al servicio y responde. | Reglas de negocio, consultas a la base. |
| `presentation/routes/<módulo>/*.routes.ts` | Solo rutas y middlewares (`router.get("/", auth, controller.list)`). | Handlers, `new` de clases, consultas. |
| `presentation/dependencies` | Único lugar donde se crean (`new`) datasources, repositorios, servicios y controllers: `buildXController()`. `repositories.dependencies.ts` solo importa de `infrastructure/`. | Lógica. |
| `presentation/middlewares` | Autenticación, permisos, carga de archivos. | — |
| `config/plugins` | Adaptadores de librerías y utilidades técnicas usadas por varias capas (JWT, bcrypt, etc.). | Reglas de negocio. |

Dirección de dependencias: `presentation → domain ← infrastructure`. El dominio no importa nada de las otras capas; `infrastructure` no importa de `presentation`.

`no-restricted-imports` en `eslint.config.mjs` comprueba estas restricciones con `npm run lint`: `domain` no importa otras capas, `config`, `data`, `generated` ni paquetes técnicos (Express, Prisma, `pg`, Socket.IO, JWT, bcrypt); `infrastructure` no importa `application` ni `presentation`; `config` y `data` no importan `presentation`. La regla de `application` ya está escrita para cuando exista esa capa. Las pruebas pueden importar lo que necesiten.

## Un controller "bien"

```ts
createTicket = async (req: Request, res: Response) => {
  try {
    const [error, dto] = CreateTicketDto.create(req.body, req.header("Idempotency-Key"));
    if (error) return res.status(400).json({ error });
    const { status, operation } = await this.mobile.createTicket(userIdFrom(req), dto!);
    return res.status(status).json({ operation });
  } catch (error) {
    return ErrorService.handleApiError(error, res);
  }
};
```

- Las reglas ("el QR no pertenece al estacionamiento", "la instalación está desconectada") viven en el servicio y se expresan con `CustomError.conflict(...)`, `CustomError.badRequest(...)`, etc.
- `ErrorService.handleApiError` traduce el error al código HTTP y al formato común `{ error, code, details }`. Un error inesperado responde 500 sin detalles internos.
- Si el servicio necesita distinguir respuestas exitosas (200 frente a 202), devuelve ese dato; el controller no lo decide.

Referencia pequeña para copiar: `routes/device-setup`.

## Repositorios

Hoy la mayoría solo reenvía al datasource. Se conservan para que un servicio dependa de un contrato del dominio y no de una implementación, y para poder combinar fuentes en el futuro (caché, otra base). Regla: **un repositorio no tiene lógica**; si algo decide, va en el servicio.

## Módulo nuevo: lista de verificación

1. Entidad y DTOs en `domain/`, con su validación.
2. Contrato del datasource (y del repositorio) en `domain/`.
3. Implementación en `infrastructure/`.
4. Servicio en `presentation/services/<módulo>` con las reglas.
5. Controller y routes en `presentation/routes/<módulo>`.
6. `buildXController()` en `presentation/dependencies`.
7. Pruebas de integración con PostgreSQL real (`tests/integration`) para las reglas del servicio y los permisos de las rutas.
8. Ejecutar `npm run check` (tipos de la app y de las pruebas, y lint) y `npm test`.

Excepción conocida: `server.ts` conecta la base al arrancar con `PostgresDatabase`.
