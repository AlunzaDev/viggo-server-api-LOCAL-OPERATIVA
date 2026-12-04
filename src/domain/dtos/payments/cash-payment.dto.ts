import { requiredText, z } from "../shared/zod";

export const ResolveTicketQrInputSchema = z.strictObject({ qrValue: z.string() }).meta({ id: "ResolveTicketQrInput" });
export const ResolveTicketQrSchema = z.object({ qrValue: requiredText("'qrValue' es requerido") });
export const StartCashSessionInputSchema = z.strictObject({ moduloId: z.string() }).meta({ id: "StartCashSessionInput" });
export const StartCashSessionSchema = z.object({ moduloId: requiredText("'moduloId' es requerido") });
export const CashInsertionInputSchema = z.strictObject({
  amount: z.number(), rawEvent: z.record(z.string(), z.unknown()).optional(),
}).meta({ id: "CashInsertionInput" });
export const CashInsertionSchema = z.object({
  amount: z.number({ error: "'amount' debe ser numerico" }), rawEvent: z.record(z.string(), z.unknown()).optional(),
});
export const CashInsertionHeadersSchema = z.looseObject({
  "idempotency-key": z.string().regex(
    /^[A-Za-z0-9._:-]{16,128}$/,
    "'Idempotency-Key' es requerido y debe tener entre 16 y 128 caracteres validos",
  ),
});
export const CancelCashSessionInputSchema = z.strictObject({ cancellationReason: z.string().optional() })
  .meta({ id: "CancelCashSessionInput" });
export const CancelCashSessionSchema = z.object({ cancellationReason: z.string().optional() });

export type ResolveTicketQrDto = z.infer<typeof ResolveTicketQrSchema>;
export type StartCashSessionDto = z.infer<typeof StartCashSessionSchema>;
export type CashInsertionDto = z.infer<typeof CashInsertionSchema>;
export type CancelCashSessionDto = z.infer<typeof CancelCashSessionSchema>;
