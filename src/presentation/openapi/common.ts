import type { ResponseConfig, RouteConfig } from "@asteasolutions/zod-to-openapi";
import type { RouteAccess } from "../routes/route-inventory";
import { z } from "./zod";
import { levelForMethod } from "../../domain/constants";

export const securitySchemes = {
  bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
  tokenHeader: { type: "apiKey", in: "header", name: "x-token" },
  syncToken: { type: "http", scheme: "bearer", description: "Token de sincronización emitido por la nube" },
} as const;

export const ApiErrorSchema = z.strictObject({
  ok: z.literal(false), message: z.string(), error: z.string().meta({ description: "Copia temporal de message" }),
  code: z.string(), statusCode: z.number().int(), details: z.record(z.string(), z.unknown()).nullable(),
}).meta({ id: "ApiError" });

export const ACCESS = {
  public: { auth: "public", roles: "any", modules: [] },
  session: { auth: "session", roles: "any", modules: [] },
  sync: { auth: "sync", roles: "any", modules: [] },
} satisfies Record<string, RouteAccess>;

/** Session access with roles and/or module groups, in the order the inventory reports them. */
export const sessionWith = (roles: readonly string[] | "any", ...modules: string[][]): RouteAccess => ({
  auth: "session",
  roles: roles === "any" ? "any" : [...roles].sort(),
  modules: modules.map((group) => [...group].sort()).sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right))),
});

const descriptions: Record<number, string> = {
  400: "Datos inválidos", 401: "Sin autorización", 403: "Acceso denegado", 404: "Recurso no encontrado",
  409: "Conflicto", 413: "Cuerpo demasiado grande", 429: "Límite de solicitudes excedido", 500: "Error inesperado",
  502: "Error del servicio externo", 503: "Servicio no disponible",
};
export const jsonBody = (schema: z.ZodType) => ({ body: { required: true, content: { "application/json": { schema } } } });
export const jsonResponse = (schema: z.ZodType, description: string): ResponseConfig => ({ description, content: { "application/json": { schema } } });
export const listResponse = (schema: z.ZodType) => z.strictObject({ items: z.array(schema), total: z.number().int() });
export const ListPageQuerySchema = z.object({
  page: z.number().int().min(1).max(500).optional().meta({ description: "Sin page ni limit se devuelve la lista completa" }),
  limit: z.number().int().min(1).max(100).optional(),
});
export const idParams = (...names: string[]) => z.object(Object.fromEntries(names.map((name) => [name, z.string()])));

export const securityFor = (access: RouteAccess): NonNullable<RouteConfig["security"]> =>
  access.auth === "session" ? [{ bearerAuth: [] }, { tokenHeader: [] }]
    : access.auth === "sync" ? [{ syncToken: [] }] : [];

export type ApiRoute = Omit<RouteConfig, "security"> & { access: RouteAccess; errors?: number[] };
export const defineRoute = ({ access, errors = [], responses, ...route }: ApiRoute): RouteConfig => {
  const routeAccess = access.modules.length && !access.level ? { ...access, level: levelForMethod(String(route.method)) } : access;
  const codes = new Set([...errors, 500]);
  if (routeAccess.auth !== "public") codes.add(401);
  if (routeAccess.auth === "session") codes.add(403);
  if (route.request?.body) codes.add(413);
  if (route.request?.body || route.request?.query || route.request?.params) codes.add(400);
  const accessNotes = [
    routeAccess.roles === "any" ? "" : `Roles permitidos: ${routeAccess.roles.join(", ")}.`,
    access.modules.length ? `Módulos: ${access.modules.map((group) => group.join(" o ")).join("; además, ")}. SUPER_ROLE omite la comprobación de módulos.` : "",
  ];
  return { ...route, description: [route.description, ...accessNotes].filter(Boolean).join("\n\n") || undefined, security: securityFor(routeAccess), "x-access": routeAccess, responses: {
    ...responses,
    ...Object.fromEntries([...codes].filter((code) => !(String(code) in responses)).map((code) => [String(code), jsonResponse(ApiErrorSchema, descriptions[code] ?? "Error")])),
  } };
};
