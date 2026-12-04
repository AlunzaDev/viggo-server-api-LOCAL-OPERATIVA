import { z } from "./zod";

export const OperationalLogSchema = z.strictObject({
  id: z.string(), kind: z.enum(["event", "incident"]), scope: z.enum(["access_flow", "device", "payment", "system"]),
  type: z.string(), severity: z.enum(["info", "warning", "critical"]), installationId: z.string().optional(),
  projectId: z.string().optional(), projectName: z.string().optional(), moduloId: z.string().optional(),
  moduloNombre: z.string().optional(), submoduloId: z.string().optional(), submoduloNombre: z.string().optional(),
  ticketId: z.string().optional(), paymentSessionId: z.string().optional(), flowId: z.string().optional(),
  source: z.enum(["backend", "device", "app", "sync", "system"]), message: z.string(),
  statusBefore: z.string().optional(), statusAfter: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(), createdAt: z.number(), updatedAt: z.number(),
}).meta({ id: "OperationalLog" });

export const FlushSummarySchema = z.strictObject({
  daysProcessed: z.number().int(), totalSourceRecordsAffected: z.number().int(), flushedDocuments: z.number().int(),
  deletedLogs: z.number().int(),
});
export const MonthlyFlushStatusSchema = z.strictObject({
  enabled: z.boolean(), partialCurrentMonthEnabled: z.boolean(), closeDay: z.number().int(), partialDays: z.array(z.number().int()),
  hour: z.string(), minute: z.string(), updatedAt: z.number().nullable(), updatedBy: z.string().nullable(),
  history: z.array(z.strictObject({
    monthKey: z.string(), status: z.enum(["running", "completed", "failed"]), startedAt: z.number(),
    completedAt: z.number().nullable(), error: z.string().nullable(), summary: z.union([FlushSummarySchema, z.null()]),
  })),
}).meta({ id: "MonthlyFlushStatus" });
