import { z } from "./zod";

export const DatabaseHealthSchema = z.strictObject({
  status: z.enum(["ok", "down"]),
  latencyMs: z.number(),
  error: z.string().optional(),
});

export const LocalProjectHealthSchema = z.strictObject({
  status: z.enum(["ok", "down"]),
  installationId: z.string(),
  proyectoId: z.string(),
  proyectoNombre: z.string(),
  linked: z.boolean(),
  lastSyncAt: z.number().nullable(),
  lastSyncStatus: z.string().nullable(),
  lastSyncError: z.string(),
});

export const DevicesHealthSchema = z.strictObject({
  status: z.enum(["ok", "degraded", "down"]),
  totalBoundDevices: z.number().int(),
  connectedDevices: z.number().int(),
  staleOrDisconnectedDevices: z.number().int(),
  heartbeatThresholdMs: z.number().int(),
  serverTime: z.number(),
});

export const OutboxHealthSchema = z.strictObject({
  pending: z.number().int(),
  oldestPendingAt: z.number().nullable(),
  lastSentAt: z.number().nullable(),
});

export const HealthSummarySchema = z.strictObject({
  service: z.literal("viggo-operativo"),
  version: z.string(),
  status: z.enum(["ok", "degraded"]),
  serverTime: z.number(),
  db: DatabaseHealthSchema,
  localProject: LocalProjectHealthSchema,
  devices: DevicesHealthSchema,
  outbox: OutboxHealthSchema.nullable(),
});

export const DatabaseHealthResponseSchema = DatabaseHealthSchema.extend({
  service: z.literal("viggo-operativo"),
});
