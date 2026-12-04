import { z } from "./zod";

const metadata = z.record(z.string(), z.unknown()).optional();
export const CashShiftSchema = z.strictObject({
  id: z.string(), proyectoId: z.string(), moduloId: z.string(), moduloIdentificador: z.string().optional(),
  moduloNombre: z.string().optional(), openedByUserId: z.string(), openedByUserName: z.string().optional(),
  status: z.enum(["open", "closed", "reconciled", "cancelled"]), openingAmount: z.number(), openedAt: z.number(),
  closedAt: z.number().optional(), closingAmountExpected: z.number().optional(), closingAmountCounted: z.number().optional(),
  differenceAmount: z.number().optional(), notes: z.string().optional(), metadata,
}).meta({ id: "CashRegisterShift" });
export const CashMovementSchema = z.strictObject({
  id: z.string(), shiftId: z.string(), proyectoId: z.string(), moduloId: z.string(), createdByUserId: z.string(),
  createdByUserName: z.string().optional(),
  type: z.enum(["opening_fund", "ticket_payment_income", "manual_income", "manual_expense", "cash_withdrawal", "refund", "adjustment"]),
  direction: z.enum(["in", "out"]), concept: z.string(), amount: z.number(), createdAt: z.number(),
  relatedTicketId: z.string().optional(), relatedPaymentId: z.string().optional(),
  relatedCashPaymentSessionId: z.string().optional(), idempotencyKey: z.string().optional(), notes: z.string().optional(), metadata,
}).meta({ id: "CashRegisterMovement" });
const denomination = z.strictObject({ label: z.string(), value: z.number(), quantity: z.number(), subtotal: z.number() });
export const CashCountSchema = z.strictObject({
  id: z.string(), shiftId: z.string(), countedByUserId: z.string(), countedByUserName: z.string().optional(),
  countedAt: z.number(), denominations: z.array(denomination), totalAmount: z.number(), notes: z.string().optional(),
}).meta({ id: "CashRegisterCount" });
export const CashCutSchema = z.strictObject({
  id: z.string(), shiftId: z.string(), generatedByUserId: z.string(), generatedByUserName: z.string().optional(),
  generatedAt: z.number(), openingAmount: z.number(), totalIn: z.number(), totalOut: z.number(), expectedAmount: z.number(),
  countedAmount: z.number(), differenceAmount: z.number(), status: z.enum(["balanced", "short", "over"]), notes: z.string().optional(),
}).meta({ id: "CashRegisterCut" });
export const CashSummarySchema = z.strictObject({
  openingAmount: z.number(), totalIn: z.number(), totalOut: z.number(), expectedAmount: z.number(),
  countedAmount: z.number().nullable(), differenceAmount: z.number().nullable(), hasCut: z.boolean(),
  cutStatus: z.enum(["balanced", "short", "over"]).nullable(),
});
export const CashPreviewSchema = z.strictObject({
  openingAmount: z.number(), totalIn: z.number(), totalOut: z.number(), expectedAmount: z.number(),
  countedAmount: z.number(), differenceAmount: z.number(), status: z.enum(["balanced", "short", "over"]),
});
export const CashDetailSchema = z.strictObject({
  shift: CashShiftSchema, summary: CashSummarySchema, movements: z.array(CashMovementSchema),
  counts: z.array(CashCountSchema), cut: z.union([CashCutSchema, z.null()]),
}).meta({ id: "CashRegisterDetail" });
export const CashShiftsSummarySchema = z.strictObject({
  totalShifts: z.number().int(), openShifts: z.number().int(), closedShifts: z.number().int(), openingAmount: z.number(),
  totalIn: z.number(), totalOut: z.number(), expectedAmount: z.number(), countedAmount: z.number(), differenceAmount: z.number(),
});
