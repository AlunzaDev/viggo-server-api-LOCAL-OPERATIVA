import type { CashPaymentSessionEntity } from "../../../domain/entities/payments/cash-payment-session.entity";
import { CustomError } from "../../../domain/errors/custom.error";
import type { CashPaymentActorContext } from "./cash-ticket-payment.service";

export function isSessionActive(status: string) {
  return (
    status === "created" ||
    status === "pending_cash" ||
    status === "partially_paid"
  );
}

export function hasDuplicateCashInsertion(
  session: CashPaymentSessionEntity,
  rawEvent?: Record<string, unknown>,
) {
  const idempotencyKey =
    typeof rawEvent?.idempotencyKey === "string"
      ? rawEvent.idempotencyKey.trim()
      : "";
  if (!idempotencyKey) return false;

  return session.events.some((event) => {
    const payload = event.payload ?? {};
    return (
      event.type === "cash_inserted" &&
      typeof payload.idempotencyKey === "string" &&
      payload.idempotencyKey === idempotencyKey
    );
  });
}

export function ensureProjectAccess(projectId: string, allowedProjectIds: string[]) {
  if (allowedProjectIds.length === 0) return;

  if (!allowedProjectIds.includes(projectId)) {
    throw CustomError.forbidden(
      "El ticket pertenece a otro proyecto y no puedes cobrarlo con este acceso",
    );
  }
}

export function ensureShiftOperator(openedByUserId: string, actor: CashPaymentActorContext) {
  if (actor.isSuperAdmin) return;

  if (openedByUserId !== actor.userId) {
    throw CustomError.forbidden(
      "Solo el usuario que abrio el turno puede operar esta caja",
    );
  }
}
