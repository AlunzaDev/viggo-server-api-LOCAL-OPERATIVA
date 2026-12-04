import { z } from "./zod";

export const ConfigStatusSchema = z.strictObject({
  cloudApiUrl: z.string(), installationId: z.string(), configured: z.boolean(), proyectoId: z.string().nullable(),
  proyectoNombre: z.string().nullable(), proyectoIdentificador: z.string().nullable(), lastLocalUpdateAt: z.number().nullable(),
  lastConfigurationVersion: z.number().nullable(), lastAccessVersion: z.number().nullable(), lastSyncAt: z.number().nullable(),
  lastSyncStatus: z.enum(["success", "success_with_warnings", "failed"]).nullable(), lastSyncError: z.string(),
  syncTokenConfigured: z.boolean(),
}).meta({ id: "ConfigStatus" });
const summary = z.strictObject({ received: z.number(), created: z.number(), updated: z.number(), unchanged: z.number() });
const configuration = z.union([
  z.strictObject({
    proyecto: z.number(), modulos: z.number(), pensiones: z.number(), pensionPasses: z.number(),
    details: z.strictObject({ proyecto: summary, modulos: summary, pensiones: summary, pensionPasses: summary }),
  }),
  z.strictObject({
    proyecto: z.number(), modulos: z.number(), pensiones: z.number(), pensionPasses: z.number(),
    skipped: z.literal(true), reason: z.string(),
  }),
]);
const access = z.union([
  z.strictObject({ users: z.number(), permissionProfiles: z.number(), details: z.strictObject({ users: summary, permissionProfiles: summary }) }),
  z.strictObject({ users: z.number(), permissionProfiles: z.number(), skipped: z.literal(true), reason: z.string() }),
]);
const issue = z.strictObject({
  severity: z.enum(["error", "warning"]), scope: z.string(), code: z.string(), message: z.string(), entityId: z.string().optional(),
});
const integrity = z.strictObject({
  ok: z.boolean(), checkedAt: z.number(), errors: z.array(issue), warnings: z.array(issue),
  counts: z.strictObject({
    proyecto: z.number(), modulos: z.number(), submodulos: z.number(), pensiones: z.number(), pensionPasses: z.number(),
    usuarios: z.number(), permissionProfiles: z.number(),
  }),
});
export const ConfigSyncResultSchema = z.strictObject({
  synced: z.literal(true), source: z.string().optional(), syncedAt: z.number(), configurationVersion: z.number().nullable(),
  accessVersion: z.number().nullable(), configuration, access, integrity,
}).meta({ id: "ConfigSyncResult" });
export const ConfigSyncAuditSchema = z.strictObject({
  id: z.string(), installationId: z.string(), proyectoId: z.string(), proyectoNombre: z.string(),
  triggeredByUserId: z.string(), triggeredByUserName: z.string(), triggerSource: z.enum(["manual", "automatic", "system"]),
  status: z.enum(["success", "success_with_warnings", "failed"]), startedAt: z.number(), finishedAt: z.number(), durationMs: z.number(),
  configurationVersion: z.number().nullable(), accessVersion: z.number().nullable(), counts: z.record(z.string(), z.unknown()),
  errorMessage: z.string(), errorCode: z.string(), metadata: z.record(z.string(), z.unknown()),
}).meta({ id: "ConfigSyncAudit" });
