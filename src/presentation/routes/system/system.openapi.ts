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
};
