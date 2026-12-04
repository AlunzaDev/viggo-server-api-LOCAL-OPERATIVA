import {
  AccessSnapshotInputSchema, ConfigurationSnapshotInputSchema, SyncBindingInputSchema,
} from "../../../domain/dtos";
import type { ApiDocs } from "../../openapi/document";
import { ACCESS, defineRoute, idParams, jsonBody, jsonResponse as json } from "../../openapi/common";
import { ModuloEntitySchema } from "../../openapi/parking-schemas";
import { z } from "../../openapi/zod";

const tags = ["Sincronización"];

export const syncDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({ method: "get", path: "/api/sync/status", tags,
    summary: "Consultar el servicio de sincronización", access: ACCESS.sync,
    responses: { 200: json(z.strictObject({
      service: z.literal("viggo-operativo-sync"), source: z.string().optional(), status: z.literal("ok"), serverTime: z.number(),
    }), "Servicio disponible") },
  }));
  registry.registerPath(defineRoute({ method: "put", path: "/api/sync/snapshots/access", tags,
    summary: "Aplicar un snapshot de acceso", access: ACCESS.sync, request: jsonBody(AccessSnapshotInputSchema),
    responses: { 200: json(z.strictObject({
      applied: z.literal(true), version: z.unknown().nullable(), users: z.number(), permissionProfiles: z.number(),
    }), "Snapshot aplicado") },
  }));
  registry.registerPath(defineRoute({ method: "put", path: "/api/sync/snapshots/configuration", tags,
    summary: "Aplicar un snapshot de configuración", access: ACCESS.sync, request: jsonBody(ConfigurationSnapshotInputSchema),
    responses: { 200: json(z.strictObject({
      applied: z.literal(true), version: z.unknown().nullable(), proyecto: z.number(), modulos: z.number(),
      pensiones: z.number(), pensionPasses: z.number(),
      details: z.strictObject({
        proyecto: z.record(z.string(), z.number()), modulos: z.record(z.string(), z.number()),
        pensiones: z.record(z.string(), z.number()), pensionPasses: z.record(z.string(), z.number()),
      }),
    }), "Snapshot aplicado") },
  }));
  for (const action of ["approve", "reject"] as const) {
    registry.registerPath(defineRoute({
      method: "patch", path: `/api/sync/modules/{id}/device-binding/${action}`, tags,
      summary: action === "approve" ? "Aprobar una vinculación" : "Rechazar una vinculación", access: ACCESS.sync,
      request: { params: idParams("id"), ...jsonBody(SyncBindingInputSchema) }, errors: [404],
      responses: { 200: json(z.strictObject({ modulo: ModuloEntitySchema }), "Vinculación resuelta") },
    }));
  }
};
