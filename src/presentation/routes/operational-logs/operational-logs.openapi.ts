import type { ApiDocs } from "../../openapi/document";
import { ACCESS, defineRoute, idParams, jsonResponse as json } from "../../openapi/common";
import { OperationalLogSchema } from "../../openapi/operations-schemas";
import { z } from "../../openapi/zod";

const tags = ["Bitácora operativa"];
const query = z.object({
  page: z.coerce.number().int().optional(), limit: z.coerce.number().int().optional(),
  kind: z.enum(["event", "incident"]).optional(), scope: z.enum(["access_flow", "device", "payment", "system"]).optional(),
  severity: z.enum(["info", "warning", "critical"]).optional(), projectId: z.string().optional(), moduloId: z.string().optional(),
  ticketId: z.string().optional(), type: z.string().optional(), search: z.string().optional(),
  from: z.union([z.string(), z.number()]).optional(), to: z.union([z.string(), z.number()]).optional(),
});
const response = z.strictObject({
  items: z.array(OperationalLogSchema),
  pagination: z.strictObject({ page: z.number().int(), limit: z.number().int(), total: z.number().int(), totalPages: z.number().int() }),
  summary: z.strictObject({ byKind: z.record(z.string(), z.number()), bySeverity: z.record(z.string(), z.number()) }),
});

export const operationalLogsDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({ method: "get", path: "/api/operational-logs", tags,
    summary: "Listar la bitácora operativa", access: ACCESS.session, request: { query },
    responses: { 200: json(response, "Bitácora operativa") },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/operational-logs/project/{projectId}", tags,
    summary: "Listar la bitácora de un proyecto", access: ACCESS.session,
    request: { params: idParams("projectId"), query }, responses: { 200: json(response, "Bitácora del proyecto") },
  }));
};
