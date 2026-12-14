# Guía: documentar un endpoint nuevo

El contrato OpenAPI 3.1 de VIGGO OPERATIVO se genera en `src/presentation/openapi/document.ts`. Consulta `/api/docs` para la referencia interactiva y `/api/openapi.json` para el documento JSON. No edites el JSON generado ni mantengas una segunda descripción manual.

## 1. Definir y reutilizar esquemas Zod

Define los esquemas de entrada en `src/domain/dtos/<module>/` y reutiliza los helpers de `shared/zod.ts`. Aplica `validate` en la ruta después de autenticación y permisos. Si el DTO usa `transform` o `preprocess`, publica además un esquema HTTP `*InputSchema` con `.meta({ id })` que describa la entrada previa a la transformación.

Los esquemas de salida deben usar `z.strictObject` y representar el JSON realmente serializado. Declara campos opcionales y nulos tal como salen, excluye secretos que no formen parte de la respuesta y no relajes un esquema para ocultar una diferencia. En reportes analíticos grandes se permiten registros para proyecciones anidadas variables, con una descripción que explique la decisión; la envoltura principal debe seguir siendo estricta.

## 2. Registrar la operación

En `<module>.openapi.ts`, usa `defineRoute`, `ACCESS` y los helpers de `src/presentation/openapi/common.ts`. El acceso debe coincidir con el router:

- `ACCESS.public`: sin autenticación.
- `ACCESS.session`: sesión web mediante Bearer JWT o `x-token`.
- `ACCESS.sync`: token de sincronización emitido por la nube.
- `sessionWith(roles, ...modulos)`: sesión con roles y grupos de módulos exactos.

```ts
registry.registerPath(defineRoute({
  method: "get",
  path: "/api/ejemplos/{id}",
  tags: ["Ejemplos"],
  summary: "Consultar ejemplo",
  access: ACCESS.session,
  request: { params: idParams("id") },
  errors: [404],
  responses: { 200: jsonResponse(ExampleSchema, "Ejemplo encontrado") },
}));
```

Usa `/{id}` en OpenAPI aunque Express use `/:id`. Exporta un registrador `xDocs: ApiDocs` e impórtalo en `MODULE_DOCS` de `document.ts`. Declara todos los estados reales, incluidas respuestas sin cuerpo. `defineRoute` agrega los errores comunes y publica `security` y `x-access`.

## 3. Probar respuestas reales

En pruebas de contrato, sustituye `fetch` por `fetchContract` de `tests/support/contract.ts`; este resuelve la operación publicada y valida una copia de la respuesta con Ajv 2020-12 sin consumirla. No cambies las aserciones existentes. `expectContract` permite comprobar además un esquema Zod explícito.

Las pruebas usan PostgreSQL temporal en `127.0.0.1:5436`. No uses el contenedor `access-now-postgres` ni una base real. La configuración de esta tarea se ejecuta así:

```powershell
npx vitest run --root . --config C:/Users/dceja/Downloads/vitest.operativo.mts
```

Si el contenedor temporal no existe, créalo con PostgreSQL 17 y publica únicamente `127.0.0.1:5436:5432` para la base `viggo_operativo_test`.

## 4. Verificar

```powershell
npm run check
npx vitest run --root . --config C:/Users/dceja/Downloads/vitest.operativo.mts
git diff --check
```

`tests/unit/openapi.test.ts` exige OpenAPI 3.1 válido, cobertura total y acceso coherente entre Express y OpenAPI, sin excepciones. Revisa también que los archivos `*.openapi.ts` y `src/presentation/openapi/*.ts` no tengan líneas mayores de 200 caracteres y que ningún esquema publique contraseñas, tokens cifrados, secretos de dispositivo en texto plano o credenciales de proveedor.

## 5. Listas

Toda lista de registros responde `{ items, total }`, con `page` y `limit` opcionales; sin ellos se devuelve completa (`listResponse` en `application/services/shared`). `tests/unit/list-contract.test.ts` recorre el OpenAPI y falla si un `GET` responde un arreglo suelto o un objeto con arreglos que no sea exactamente `{ items, total }`.

Excepciones (respuestas con colecciones que no son una lista de registros):

| Ruta | Por qué |
|---|---|
| `GET /api/system/update-status` | Estado de la actualización; `blockedBy` son motivos, no registros |
| `GET /api/device-setup/catalogs` | Catálogo compuesto (módulos y proyectos) para vincular un dispositivo |
| `GET /api/cash-register/shifts/{shiftId}` | Detalle de un turno con sus movimientos y conteos |
| `GET /api/local-reports/snapshot` | Reporte compuesto que se envía a ADMIN |
| `GET /api/monthly-flush/admin` | Estado del cierre mensual con días parciales e historial |
| `GET /api/operational-logs` y `/project/{projectId}` | `{ items, total }` más `summary`, el conteo por nivel de todo el filtro |

Para agregar una excepción hay que anotarla aquí y en `NOT_LISTS` de la prueba, con su razón.
