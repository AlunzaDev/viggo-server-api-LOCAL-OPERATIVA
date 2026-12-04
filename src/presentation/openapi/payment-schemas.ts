import { PaginationSchema } from "./parking-schemas";
import { z } from "./zod";

export const PaymentSchema = z.strictObject({
  id: z.string(), user: z.string(), type: z.enum(["ticket", "pension", "renewal"]), concept: z.string(),
  amount: z.number(), currency: z.string(), status: z.enum(["succeeded", "pending", "failed", "refunded"]), paidAt: z.number(),
  providerReference: z.string().optional(),
  paymentMethod: z.strictObject({ brand: z.string().optional(), last4: z.string().optional() }).optional(),
  reference: z.strictObject({ type: z.enum(["ticket", "pension", "renewal"]), id: z.string() }),
  parking: z.strictObject({ id: z.string().optional(), name: z.string().optional(), city: z.string().optional() }).optional(),
  rawProviderStatus: z.string().optional(),
}).meta({ id: "Payment" });
export const PaymentPageSchema = z.strictObject({
  payments: z.array(PaymentSchema), items: z.array(PaymentSchema), total: z.number().int(), page: z.number().int(),
  limit: z.number().int(), totalPages: z.number().int(), pagination: PaginationSchema,
});
const eventTypes = [
  "session_created", "qr_resolved", "cash_inserted", "cash_rejected", "change_calculated",
  "session_completed", "session_cancelled", "session_expired", "session_failed",
] as const;
export const CashPaymentSessionSchema = z.strictObject({
  id: z.string(), ticketId: z.string(), idBoleto: z.string(),
  status: z.enum(["created", "pending_cash", "partially_paid", "paid", "cancelled", "expired", "failed"]),
  amountExpected: z.number(), amountReceived: z.number(), changeAmount: z.number(), moduloId: z.string(),
  moduloIdentificador: z.string().optional(), moduloNombre: z.string().optional(), deviceId: z.string().optional(),
  cashRegisterShiftId: z.string().optional(), startedAt: z.number(), completedAt: z.number().optional(), cancelledAt: z.number().optional(),
  events: z.array(z.strictObject({
    type: z.enum(eventTypes), amount: z.number().optional(), payload: z.record(z.string(), z.unknown()).optional(), createdAt: z.number(),
  })),
}).meta({ id: "CashPaymentSession" });
