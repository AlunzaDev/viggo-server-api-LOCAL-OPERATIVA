import type { ApiDocs } from "../../openapi/document";
import { ACCESS, defineRoute, jsonResponse as json } from "../../openapi/common";
import { z } from "../../openapi/zod";

const DesiredReleaseSchema = z.strictObject({
  version: z.string(),
  image: z.string(),
  digest: z.string(),
  platform: z.literal("linux/amd64"),
  channel: z.enum(["general", "pilot"]),
});

const UpdateStatusSchema = z.strictObject({
  currentVersion: z.string(),
  desired: DesiredReleaseSchema.nullable(),
  canUpdate: z.boolean(),
  blockedBy: z.array(z.string()),
});

const UpdateResultBodySchema = z.strictObject({
  id: z.string().min(1).max(80),
  status: z.enum(["updated", "rolled_back", "failed"]),
  from: z.string().max(40),
  to: z.string().max(40),
  reason: z.string().max(500).optional(),
});

const UpdateResultResponseSchema = z.strictObject({
  registered: z.literal(true),
  duplicate: z.boolean(),
});

export const systemDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({
    method: "get",
    path: "/api/system/update-status",
    tags: ["Sistema"],
    summary: "Consultar si OPERATIVO puede actualizarse",
    description: "Ruta interna disponible únicamente desde loopback o la red privada de Docker.",
    access: ACCESS.public,
    errors: [403],
    responses: { 200: json(UpdateStatusSchema, "Estado de actualización") },
  }));
  registry.registerPath(defineRoute({
    method: "post",
    path: "/api/system/update-result",
    tags: ["Sistema"],
    summary: "Registrar el resultado de una actualización de OPERATIVO",
    description: "Ruta interna disponible únicamente desde loopback o la red privada de Docker.",
    access: ACCESS.public,
    errors: [400, 403],
    request: { body: { required: true, content: { "application/json": { schema: UpdateResultBodySchema } } } },
    responses: { 200: json(UpdateResultResponseSchema, "Resultado registrado") },
  }));
};
