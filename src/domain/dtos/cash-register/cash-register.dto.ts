import { requiredText, z } from "../shared/zod";

export const OpenCashShiftInputSchema = z.strictObject({
  moduloId: z.string(), openingAmount: z.number(), notes: z.string().optional(),
}).meta({ id: "OpenCashShiftInput" });
export const OpenCashShiftSchema = z.object({
  moduloId: requiredText("'moduloId' es requerido"),
  openingAmount: z.number({ error: "'openingAmount' debe ser numerico" }), notes: z.string().optional(),
});

export const CashMovementInputSchema = z.strictObject({
  type: z.string(), direction: z.string().optional(), concept: z.string(), amount: z.number(),
  notes: z.string().optional(), metadata: z.record(z.string(), z.unknown()).optional(),
}).meta({ id: "CashMovementInput" });
export const CashMovementSchema = z.object({
  type: requiredText("'type' es requerido"), direction: z.string().trim().optional(),
  concept: requiredText("'concept' es requerido"), amount: z.number({ error: "'amount' debe ser numerico" }),
  notes: z.string().optional(), metadata: z.record(z.string(), z.unknown()).optional(),
});

const idempotencyKey = z.string().regex(
  /^[A-Za-z0-9._:-]{16,128}$/,
  "'Idempotency-Key' es requerido y debe tener entre 16 y 128 caracteres validos",
);
export const CashMovementHeadersSchema = z.looseObject({ "idempotency-key": idempotencyKey });

export const CashDenominationInputSchema = z.strictObject({
  label: z.string(), value: z.number(), quantity: z.number(),
});
export const CashCountInputSchema = z.strictObject({
  denominations: z.array(CashDenominationInputSchema), notes: z.string().optional(),
}).meta({ id: "CashCountInput" });
export const CashCountSchema = z.object({
  denominations: z.array(z.unknown(), { error: "'denominations' debe ser arreglo" }), notes: z.string().optional(),
});

export const CashShiftListQueryInputSchema = z.looseObject({
  moduloId: z.string().optional(), status: z.string().optional(), dateFrom: z.string().optional(), dateTo: z.string().optional(),
  page: z.string().optional(), limit: z.string().optional(), includeSummary: z.string().optional(),
}).meta({ id: "CashShiftListQueryInput" });
export const CashShiftListQuerySchema = z.looseObject({}).transform((query) => ({
  ...query, moduloId: typeof query.moduloId === "string" ? query.moduloId.trim() || undefined : undefined,
  status: typeof query.status === "string" ? query.status.trim() || undefined : undefined,
  dateFrom: query.dateFrom ? Number(query.dateFrom) : undefined, dateTo: query.dateTo ? Number(query.dateTo) : undefined,
  page: query.page ? Number(query.page) : undefined, limit: query.limit ? Number(query.limit) : undefined,
  includeSummary: query.includeSummary === "true",
}));

export type OpenCashShiftDto = z.infer<typeof OpenCashShiftSchema>;
export type CashMovementDto = z.infer<typeof CashMovementSchema>;
export type CashCountDto = z.infer<typeof CashCountSchema>;
export type CashShiftListQueryDto = z.infer<typeof CashShiftListQuerySchema>;
