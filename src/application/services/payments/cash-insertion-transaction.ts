import { envs } from "../../../config";
import type { CashPaymentSessionEntity } from "../../../domain/entities/payments/cash-payment-session.entity";
import { CustomError } from "../../../domain/errors/custom.error";
import type { CashRegisterShiftRepository } from "../../../domain/repositories/cash-register/cash-register-shift.repository";
import type { TicketRepository } from "../../../domain/repositories/parking/ticket.repository";
import type { CashPaymentSessionRepository } from "../../../domain/repositories/payments/cash-payment-session.repository";
import type { CashTicketPaymentRepository } from "../../../domain/repositories/payments/cash-ticket-payment.repository";
import type { TransactionRunner } from "../../../domain/datasources/system/transaction";
import type { OperationalLogsService } from "../operational-logs/operational-logs.service";
import type { CashPaymentActorContext } from "./cash-ticket-payment.service";
import { ensureProjectAccess, ensureShiftOperator, isSessionActive } from "./cash-payment-guards";

export async function registerCashInsertion(
  ticketRepository: TicketRepository,
  cashPaymentSessionRepository: CashPaymentSessionRepository,
  cashRegisterShiftRepository: CashRegisterShiftRepository,
  cashPayments: CashTicketPaymentRepository,
  operationalLogsService: OperationalLogsService,
  transactions: TransactionRunner,
  sessionId: string,
  amount: number,
  actor: CashPaymentActorContext,
  rawEvent?: Record<string, unknown>,
) {
  const session = await cashPaymentSessionRepository.findById(sessionId);

  if (!session) {
    throw CustomError.notFound("Sesion de cobro no encontrada");
  }

  const ticket = await ticketRepository.findById(session.ticketId);
  if (!ticket) {
    throw CustomError.notFound("Ticket no encontrado");
  }

  ensureProjectAccess(ticket.proyecto, actor.allowedProjectIds);

  if (!isSessionActive(session.status)) {
    throw CustomError.badRequest("La sesion ya no esta activa");
  }

  const idempotencyKey =
    typeof rawEvent?.idempotencyKey === "string"
      ? rawEvent.idempotencyKey.trim()
      : "";
  const duplicateEvent = idempotencyKey
    ? session.events.find((event) => {
        const payload = event.payload ?? {};
        return (
          event.type === "cash_inserted" &&
          typeof payload.idempotencyKey === "string" &&
          payload.idempotencyKey === idempotencyKey
        );
      })
    : undefined;

  if (duplicateEvent) {
    return session;
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    throw CustomError.badRequest("El monto registrado en POS no es valido");
  }

  if (session.cashRegisterShiftId) {
    const activeShift = await cashRegisterShiftRepository.findById(
      session.cashRegisterShiftId,
    );
    if (!activeShift) {
      throw CustomError.badRequest("El turno de caja asociado no existe");
    }
    ensureShiftOperator(activeShift.openedByUserId, actor);
  }

  return commitCashInsertionTransaction(
    ticketRepository,
    cashPayments,
    operationalLogsService,
    transactions,
    {
      session,
      amount,
      rawEvent,
      actor,
    },
  );
}

async function commitCashInsertionTransaction(
  ticketRepository: TicketRepository,
  cashPayments: CashTicketPaymentRepository,
  operationalLogsService: OperationalLogsService,
  transactions: TransactionRunner,
  options: {
    session: CashPaymentSessionEntity;
    amount: number;
    rawEvent?: Record<string, unknown>;
    actor: CashPaymentActorContext;
  },
) {
  // Session update, ticket, payment and cash movement commit together or not at all.
  const finalSession = await transactions.run(async (tx): Promise<CashPaymentSessionEntity> => {
    const currentSession = await cashPayments.findSessionById(options.session.id, tx);

    if (!currentSession) {
      throw CustomError.notFound("Sesion de cobro no encontrada");
    }

    if (!isSessionActive(currentSession.status)) {
      throw CustomError.badRequest("La sesion ya no esta activa");
    }

    const idempotencyKey =
      typeof options.rawEvent?.idempotencyKey === "string"
        ? options.rawEvent.idempotencyKey.trim()
        : "";
    const duplicateEvent = idempotencyKey
      ? currentSession.events.find((event) => {
          const payload = event.payload ?? {};
          return (
            event.type === "cash_inserted" &&
            typeof payload.idempotencyKey === "string" &&
            payload.idempotencyKey === idempotencyKey
          );
        })
      : undefined;

    if (duplicateEvent) {
      return currentSession;
    }

    const ticket = await cashPayments.findTicketById(currentSession.ticketId, tx);

    if (!ticket) {
      throw CustomError.notFound("Ticket no encontrado");
    }

    if (ticket.pagado === true) {
      throw CustomError.badRequest("El ticket ya fue pagado");
    }

    const shift = currentSession.cashRegisterShiftId
      ? await cashPayments.findShiftById(currentSession.cashRegisterShiftId, tx)
      : null;

    if (currentSession.cashRegisterShiftId && !shift) {
      throw CustomError.badRequest("El turno de caja asociado no existe");
    }

    if (shift) {
      if (String(shift.status) !== "open") {
        throw CustomError.badRequest("El turno de caja ya no esta abierto");
      }
      ensureShiftOperator(String(shift.openedByUserId ?? ""), options.actor);
    }

    const now = Date.now();
    const nextAmountReceived = currentSession.amountReceived + options.amount;
    const nextChange =
      nextAmountReceived > currentSession.amountExpected
        ? nextAmountReceived - currentSession.amountExpected
        : 0;
    const nextStatus =
      nextAmountReceived >= currentSession.amountExpected
        ? "paid"
        : "partially_paid";

    const events: CashPaymentSessionEntity["events"] = [
      {
        type: "cash_inserted",
        amount: options.amount,
        payload: options.rawEvent,
        createdAt: now,
      },
    ];

    if (nextStatus === "paid") {
      events.push(
        {
          type: "change_calculated",
          amount: nextChange,
          createdAt: now,
          payload: {
            amountExpected: currentSession.amountExpected,
            amountReceived: nextAmountReceived,
          },
        },
        {
          type: "session_completed",
          createdAt: now,
          payload: {
            ticketId: currentSession.ticketId,
            paidAt: now,
            completedByUserId: options.actor.userId,
            completedByUserName: options.actor.userName,
          },
        },
      );
    }

    const updatedSession = await cashPayments.applySessionInsertion(
      currentSession.id,
      {
        amountReceived: nextAmountReceived,
        changeAmount: nextChange,
        status: nextStatus,
        completedAt: nextStatus === "paid" ? now : undefined,
        events,
      },
      tx,
    );

    if (!updatedSession) {
      throw CustomError.notFound("Sesion de cobro no encontrada");
    }

    if (nextStatus !== "paid") {
      return updatedSession;
    }

    await cashPayments.markTicketPaid(currentSession.ticketId, now, tx);

    const providerReference = `pos_session_${currentSession.id}`;
    let paymentId = await cashPayments.findPaymentIdByProviderReference(providerReference, tx);

    if (!paymentId) {
      const project = await cashPayments.findProjectById(ticket.proyecto, tx);

      paymentId = await cashPayments.createPayment(
        {
          user: ticket.usuario,
          amount: Number(ticket.monto ?? 0),
          currency: envs.PAYMENT_CURRENCY.toUpperCase(),
          paidAt: now,
          providerReference,
          ticketId: currentSession.ticketId,
          parking: project ? { id: project.id, name: project.nombre, city: project.ciudad } : undefined,
        },
        tx,
      );
    }

    if (currentSession.cashRegisterShiftId && shift) {
      const movementExists = await cashPayments.hasMovementForCashPaymentSession(currentSession.id, tx);

      if (!movementExists) {
        await cashPayments.createIncomeMovement(
          {
            shiftId: currentSession.cashRegisterShiftId,
            proyectoId: String(ticket.proyecto ?? ""),
            moduloId: currentSession.moduloId,
            createdByUserId: options.actor.userId,
            createdByUserName: options.actor.userName || String(shift.openedByUserName ?? "") || undefined,
            amount: currentSession.amountExpected,
            createdAt: now,
            relatedTicketId: currentSession.ticketId,
            relatedPaymentId: paymentId,
            relatedCashPaymentSessionId: currentSession.id,
            metadata: {
              amountReceived: nextAmountReceived,
              changeAmount: nextChange,
              source: "cash_payment_transaction",
            },
          },
          tx,
        );
      }
    }

    return updatedSession;
  });

  if (!finalSession) {
    throw CustomError.notFound("Sesion de cobro no encontrada");
  }

  const resolvedSession = finalSession as CashPaymentSessionEntity;
  const finalTicket = await ticketRepository.findById(resolvedSession.ticketId);

  await operationalLogsService.logEvent({
    scope: "payment",
    type: resolvedSession.status === "paid" ? "cash_payment_completed" : "cash_inserted",
    source: "device",
    message:
      resolvedSession.status === "paid"
        ? "El cobro en efectivo se completo correctamente desde la caja."
        : "La caja registro una insercion de efectivo en la sesion activa.",
    projectId: finalTicket?.proyecto,
    moduloId: resolvedSession.moduloId,
    ticketId: resolvedSession.ticketId,
    paymentSessionId: resolvedSession.id,
    flowId: resolvedSession.ticketId,
    metadata: {
      idBoleto: resolvedSession.idBoleto,
      insertedAmount: options.amount,
      amountExpected: resolvedSession.amountExpected,
      amountReceived: resolvedSession.amountReceived,
      changeAmount: resolvedSession.changeAmount,
      cashRegisterShiftId: resolvedSession.cashRegisterShiftId,
      rawEvent: options.rawEvent,
      processedByUserId: options.actor.userId,
      processedByUserName: options.actor.userName,
    },
  });

  return resolvedSession;
}
