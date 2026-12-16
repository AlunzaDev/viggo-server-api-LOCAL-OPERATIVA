import { resolveDirectionFromType } from "../../../domain/policies/cash-register/cash-movement-policy";
import { CustomError } from "../../../domain/errors/custom.error";
import type {
  CashRegisterMovementDirection,
  CashRegisterMovementType,
  CashRegisterMovementEntity,
} from "../../../domain/entities/cash-register/cash-register-movement.entity";
import type { CashRegisterShiftEntity } from "../../../domain/entities/cash-register/cash-register-shift.entity";
import type { CashRegisterActorContext } from "./cash-register.service";

export interface RegisterMovementInput {
  idempotencyKey: string;
  type: CashRegisterMovementType;
  direction?: CashRegisterMovementDirection;
  concept: string;
  amount: number;
  notes?: string;
  metadata?: Record<string, unknown>;
}

export function ensureProjectAccess(
  projectId: string,
  actor: CashRegisterActorContext,
) {
  if (actor.isSuperAdmin) return;

  if (!actor.allowedProjectIds.includes(projectId)) {
    throw CustomError.forbidden("No tienes acceso al proyecto solicitado");
  }
}

export function ensureShiftOpen(shift: CashRegisterShiftEntity) {
  if (shift.status !== "open") {
    throw CustomError.badRequest("El turno de caja ya no esta abierto");
  }
}

export function ensureShiftOperator(
  shift: CashRegisterShiftEntity,
  actor: CashRegisterActorContext,
) {
  if (actor.isSuperAdmin) return;

  if (shift.openedByUserId !== actor.userId) {
    throw CustomError.forbidden(
      "Solo el usuario que abrio el turno puede operar esta caja",
    );
  }
}

export function ensureMatchingIdempotentMovement(
  movement: CashRegisterMovementEntity,
  shift: CashRegisterShiftEntity,
  input: RegisterMovementInput,
  actor: CashRegisterActorContext,
) {
  const expectedDirection = input.direction ?? resolveDirectionFromType(input.type);
  const matches =
    movement.shiftId === shift.id &&
    movement.createdByUserId === actor.userId &&
    movement.type === input.type &&
    movement.direction === expectedDirection &&
    movement.concept === input.concept.trim() &&
    movement.amount === Number(input.amount);

  if (!matches) {
    throw CustomError.conflict(
      "La clave de idempotencia ya fue usada para otra operacion",
      undefined,
      "IDEMPOTENCY_KEY_REUSED",
    );
  }
}
