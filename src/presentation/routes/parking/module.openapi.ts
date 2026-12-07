import { ModuleListQueryInputSchema } from "../../../domain/dtos/parking/module-list-query.dto";
import type { ApiDocs } from "../../openapi/document";
import {
  ACCESS, defineRoute, idParams, jsonBody, jsonResponse as json, sessionWith,
} from "../../openapi/common";
import {
  ModuleRemoteSupportSchema, ModuleSchema, ModuleSubmoduleSchema, PaginationSchema,
} from "../../openapi/parking-schemas";
import { z } from "../../openapi/zod";

const tags = ["Módulos"];
const adminModules = sessionWith(["ADMIN_ROLE", "SUPER_ROLE"], ["modules"]);
const moduleResponse = z.strictObject({ modulo: ModuleSchema });
const modules = z.array(ModuleSchema);
const moduleList = z.union([
  z.strictObject({ modulos: modules }),
  z.strictObject({
    modulos: modules, items: modules, total: z.number().int(), page: z.number().int(), limit: z.number().int(),
    totalPages: z.number().int(), pagination: PaginationSchema,
  }),
]);
const bindingInput = z.strictObject({ fingerprint: z.string().optional(), notes: z.string().optional() })
  .meta({ id: "DeviceBindingResolutionInput" });
const viewModeInput = z.strictObject({ viewMode: z.union([z.string(), z.number()]).optional() })
  .meta({ id: "RemoteSupportViewModeInput" });
const sessionBase = {
  url: z.string().url(), loginUrl: z.string().url(), targetUrl: z.string().url(), viewMode: z.number().int(),
  expiresInSeconds: z.number().int(),
};
const moduleSession = z.strictObject({
  ...sessionBase, deviceId: z.string(), deviceName: z.string(),
});
const projectSession = z.strictObject({
  ...sessionBase, projectId: z.string(), projectName: z.string(),
});
const candidate = z.strictObject({
  deviceId: z.string(), name: z.string(), ips: z.array(z.string()), groupId: z.string(),
});
const matchedDevice = candidate;
const resolveResult = z.union([
  z.strictObject({
    resolved: z.literal(false), reason: z.literal("DEVICE_NOT_FOUND"), targetIp: z.string(),
    candidates: z.array(candidate),
  }),
  z.strictObject({
    resolved: z.literal(true), modulo: ModuleSchema.nullable(), remoteSupport: ModuleRemoteSupportSchema,
    matchedDevice,
  }),
]);

export const moduleDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({
    method: "get", path: "/api/modulos", tags, summary: "Listar módulos",
    access: ACCESS.session, request: { query: ModuleListQueryInputSchema },
    responses: { 200: json(moduleList, "Módulos visibles") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/modulos/pending-device-bindings", tags,
    summary: "Listar vinculaciones de dispositivo pendientes", access: adminModules,
    responses: { 200: json(z.strictObject({ modulos: modules }), "Módulos pendientes") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/modulos/proyecto/{proyectoId}", tags, summary: "Listar módulos del proyecto",
    access: ACCESS.session,
    request: { params: idParams("proyectoId"), query: ModuleListQueryInputSchema },
    responses: { 200: json(moduleList, "Módulos del proyecto") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/modulos/identificador/{identificador}", tags,
    summary: "Consultar un módulo por identificador", access: ACCESS.session,
    request: { params: idParams("identificador") }, errors: [404],
    responses: { 200: json(moduleResponse, "Módulo encontrado") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/modulos/{id}/submodulos", tags, summary: "Listar submódulos",
    access: ACCESS.session, request: { params: idParams("id") }, errors: [404],
    responses: { 200: json(z.strictObject({ submodulos: z.array(ModuleSubmoduleSchema) }), "Submódulos") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/modulos/{id}", tags, summary: "Consultar un módulo",
    access: ACCESS.session, request: { params: idParams("id") }, errors: [404],
    responses: { 200: json(moduleResponse, "Módulo encontrado") },
  }));
  for (const [suffix, summary] of [
    ["reset", "Reiniciar la vinculación del dispositivo"],
    ["approve", "Aprobar la vinculación del dispositivo"],
    ["reject", "Rechazar la vinculación del dispositivo"],
    ["pending", "Reabrir la vinculación del dispositivo"],
  ] as const) {
    registry.registerPath(defineRoute({
      method: "patch", path: `/api/modulos/{id}/device-binding/${suffix}`, tags, summary,
      access: adminModules, request: { params: idParams("id"), ...jsonBody(bindingInput) }, errors: [404],
      responses: { 200: json(moduleResponse, "Vinculación actualizada") },
    }));
  }
  registry.registerPath(defineRoute({
    method: "post", path: "/api/modulos/remote-support/session-url", tags,
    summary: "Crear una sesión de soporte para el proyecto", access: adminModules,
    request: jsonBody(z.strictObject({ projectId: z.string() })), errors: [404, 409, 503],
    responses: { 200: json(projectSession, "Sesión creada") },
  }));
  registry.registerPath(defineRoute({
    method: "post", path: "/api/modulos/{id}/remote-support/resolve-device", tags,
    summary: "Resolver el dispositivo de soporte remoto", access: adminModules,
    request: { params: idParams("id") }, errors: [404, 503],
    responses: { 200: json(resolveResult, "Dispositivo resuelto") },
  }));
  registry.registerPath(defineRoute({
    method: "post", path: "/api/modulos/{id}/remote-support/session-url", tags,
    summary: "Crear una sesión de soporte para el módulo", access: adminModules,
    request: { params: idParams("id"), ...jsonBody(viewModeInput) }, errors: [404, 409, 503],
    responses: { 200: json(moduleSession, "Sesión creada") },
  }));
};
