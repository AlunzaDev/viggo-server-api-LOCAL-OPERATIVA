import { PaginationSchema } from "./parking-schemas";
import { z } from "./zod";

export const TicketSchema = z.strictObject({
  id: z.string(), proyecto: z.string(), entrada: z.string(), usuario: z.string(), idBoleto: z.string(),
  horaInicio: z.number(), salida: z.string().optional(), horaConsulta: z.number(), horaCobro: z.number(),
  horaSalida: z.number(), duracion: z.number(), monto: z.number(), pagado: z.boolean(),
  status: z.enum(["ACTIVE", "COMPLETED", "FRAUD"]), barrierOpenedAt: z.number(), barrierConfirmedAt: z.number(),
  fraudDetectedAt: z.number(), fraudReason: z.string(), idempotencyKey: z.string().optional(),
  exitIdempotencyKey: z.string().optional(), runtimeEventIds: z.array(z.string()).optional(), tarifaVersion: z.number().nullable().optional(),
}).meta({ id: "Ticket" });

export const LegacyTicketSchema = z.strictObject({
  uid: z.string(),
  proyecto: z.strictObject({ _id: z.string(), nombre: z.string(), ciudad: z.string() }),
  entrada: z.strictObject({ _id: z.string(), nombre: z.string() }), usuario: z.string(), idBoleto: z.string(),
  horaInicio: z.number(), salida: z.string().optional(), horaConsulta: z.number(), horaCobro: z.number(),
  horaSalida: z.number(), duracion: z.number(), monto: z.number(), pagado: z.boolean(),
}).meta({ id: "LegacyTicket" });

export const TicketPageSchema = z.strictObject({
  tickets: z.array(TicketSchema), items: z.array(TicketSchema), total: z.number().int(), page: z.number().int(),
  limit: z.number().int(), totalPages: z.number().int(), pagination: PaginationSchema,
});

export const LegacyTicketPageSchema = z.strictObject({
  tickets: z.array(LegacyTicketSchema), items: z.array(LegacyTicketSchema), total: z.number().int(), page: z.number().int(),
  limit: z.number().int(), totalPages: z.number().int(), pagination: PaginationSchema,
});

export const ParkingRateRulesSchema = z.strictObject({
  toleranceMinutes: z.number(), firstBlockMinutes: z.number(), firstBlockPrice: z.number(), fractionMinutes: z.number(),
  fractionPrice: z.number(), dailyMax: z.number().nullable(),
}).meta({ id: "ParkingRateRules" });
export const ParkingRateSchema = ParkingRateRulesSchema.extend({
  id: z.string(), proyectoId: z.string(), version: z.number().int(), createdAt: z.number(), createdBy: z.string(),
}).meta({ id: "ParkingRate" });
export const FeeSchema = z.strictObject({
  minutes: z.number().int(), amount: z.number(),
  lines: z.array(z.strictObject({ concept: z.string(), amount: z.number() })),
});
