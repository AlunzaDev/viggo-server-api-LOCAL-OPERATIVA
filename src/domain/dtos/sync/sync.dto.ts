import { z } from "../shared/zod";

const snapshotItem = z.record(z.string(), z.unknown());
export const AccessSnapshotInputSchema = z.strictObject({
  version: z.unknown().optional(), users: z.array(snapshotItem).optional(), permissionProfiles: z.array(snapshotItem).optional(),
}).meta({ id: "AccessSnapshotInput" });
export const ConfigurationSnapshotInputSchema = z.strictObject({
  version: z.unknown().optional(), proyecto: snapshotItem.nullable().optional(), modulos: z.array(snapshotItem).optional(),
  pensiones: z.array(snapshotItem).optional(), pensionPasses: z.array(snapshotItem).optional(),
}).meta({ id: "ConfigurationSnapshotInput" });
export const SyncBindingInputSchema = z.strictObject({
  fingerprint: z.string().optional(), resolvedByUserId: z.string().optional(), resolvedByUserName: z.string().optional(),
  rejectionReason: z.string().optional(), notes: z.string().optional(),
}).meta({ id: "SyncBindingInput" });

const DAY_MS = 24 * 60 * 60 * 1000;
export const LocalReportQueryInputSchema = z.object({
  proyectoId: z.string().optional(), from: z.union([z.string(), z.number()]).optional(), to: z.union([z.string(), z.number()]).optional(),
}).meta({ id: "LocalReportQueryInput" });
export const LocalReportQuerySchema = z.looseObject({}).transform((query) => {
  const now = Date.now();
  const number = (value: unknown, fallback: number) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const first = number(query.from, now - DAY_MS);
  const second = number(query.to, now);
  return {
    ...query, proyectoId: typeof query.proyectoId === "string" ? query.proyectoId.trim() : "",
    from: Math.min(first, second), to: Math.max(first, second),
  };
});
export const LocalHeartbeatQuerySchema = z.looseObject({
  proyectoId: z.string().trim().min(1, "proyectoId es requerido"),
});
export type LocalReportQueryDto = z.infer<typeof LocalReportQuerySchema>;
