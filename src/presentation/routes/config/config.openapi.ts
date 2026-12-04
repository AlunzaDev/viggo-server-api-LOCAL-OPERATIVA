import type { ApiDocs } from "../../openapi/document";
import { ACCESS, defineRoute, jsonResponse as json, sessionWith } from "../../openapi/common";
import { ConfigStatusSchema, ConfigSyncAuditSchema, ConfigSyncResultSchema } from "../../openapi/config-schemas";
import { z } from "../../openapi/zod";

const tags = ["Configuración"];
const admin = sessionWith(["ADMIN_ROLE", "SUPER_ROLE"]);
const limitQuery = z.object({ limit: z.coerce.number().int().optional() });

export const configDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({ method: "get", path: "/api/config/status", tags,
    summary: "Consultar el estado de sincronización", access: admin,
    responses: { 200: json(z.strictObject({ status: ConfigStatusSchema }), "Estado local") },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/config/sync-audits", tags,
    summary: "Listar auditorías de sincronización", access: admin, request: { query: limitQuery },
    responses: { 200: json(z.strictObject({ audits: z.array(ConfigSyncAuditSchema) }), "Auditorías") },
  }));
  registry.registerPath(defineRoute({ method: "post", path: "/api/config/sync-now", tags,
    summary: "Sincronizar ahora", access: admin, errors: [502, 503],
    responses: { 200: json(ConfigSyncResultSchema, "Configuración sincronizada") },
  }));
  registry.registerPath(defineRoute({ method: "post", path: "/api/config/sync-now/service", tags,
    summary: "Sincronizar desde el servicio cloud", access: ACCESS.sync, errors: [502, 503],
    responses: { 200: json(ConfigSyncResultSchema, "Configuración sincronizada") },
  }));
};
