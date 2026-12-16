import type { ParkingFeeService } from "../parking/parking-fee.service";
import { CashPaymentSessionEntity } from "../../../domain/entities/payments/cash-payment-session.entity";
import type { TicketEntity } from "../../../domain/entities/parking/ticket.entity";
import { CustomError } from "../../../domain/errors/custom.error";
import { CashRegisterShiftRepository } from "../../../domain/repositories/cash-register/cash-register-shift.repository";
import { TicketRepository } from "../../../domain/repositories/parking/ticket.repository";
import { CashPaymentSessionRepository } from "../../../domain/repositories/payments/cash-payment-session.repository";
import { PaymentRepository } from "../../../domain/repositories/payments/payment.repository";
import { CashTicketPaymentRepository } from "../../../domain/repositories/payments/cash-ticket-payment.repository";
import type { TransactionRunner } from "../../../domain/datasources/system/transaction";
import { UniqueConstraintError } from "../../../domain/errors/unique-constraint.error";
import { CashRegisterService } from "../cash-register/cash-register.service";
import { OperationalLogsService } from "../operational-logs/operational-logs.service";
import { getModuleTypeCapabilities } from "../../../domain/entities/parking/module-type-capabilities.entity";
import { parseModuleType } from "../../../domain/entities/parking/module-type.entity";
import { registerCashInsertion } from "./cash-insertion-transaction";
import { resolveTicketFromQr } from "./cash-ticket-resolution";
import { ensureProjectAccess, ensureShiftOperator, isSessionActive } from "./cash-payment-guards";

export interface CashPaymentActorContext {
  userId: string;
  userName?: string;
  allowedProjectIds: string[];
  isSuperAdmin: boolean;
}

export class CashTicketPaymentService {
  constructor(
    private readonly ticketRepository: TicketRepository,
    private readonly cashPaymentSessionRepository: CashPaymentSessionRepository,
    private readonly paymentRepository: PaymentRepository,
    private readonly cashRegisterShiftRepository: CashRegisterShiftRepository,
    private readonly cashRegisterService: CashRegisterService,
    private readonly cashPayments: CashTicketPaymentRepository,
    private readonly operationalLogsService: OperationalLogsService,
    private readonly transactions: TransactionRunner,
    private readonly fees: ParkingFeeService,
  ) {}

  async resolveTicketFromQr(qrValue: string, allowedProjectIds: string[] = []) {
    return resolveTicketFromQr(
      this.ticketRepository,
      this.cashPaymentSessionRepository,
      this.operationalLogsService,
      this.fees,
      qrValue,
      allowedProjectIds,
    );
  }

  async startCashSession(
    ticketId: string,
    moduloId: string,
    actor: CashPaymentActorContext,
  ) {
    const ticket = await this.ticketRepository.findById(ticketId);

    if (!ticket) {
      throw CustomError.notFound("Ticket no encontrado");
    }

    ensureProjectAccess(ticket.proyecto, actor.allowedProjectIds);

    if (ticket.pagado) {
      throw CustomError.badRequest("El ticket ya fue pagado");
    }

    if (ticket.monto <= 0) {
      throw CustomError.badRequest("El ticket no tiene monto por cobrar");
    }

    const modulo = await this.cashPayments.findModuleById(moduloId);
    if (!modulo) {
      throw CustomError.notFound("Caja no encontrada");
    }

    const moduleProjectId = String(modulo.proyecto ?? "");
    if (!moduleProjectId || moduleProjectId !== ticket.proyecto) {
      throw CustomError.badRequest(
        "La caja seleccionada no pertenece al proyecto del ticket",
      );
    }

    const moduloTipo = parseModuleType(modulo.tipo);
    if (!moduloTipo || !getModuleTypeCapabilities(moduloTipo).canChargePayments) {
      throw CustomError.badRequest("El modulo seleccionado no es un POS");
    }

    if (modulo.estado === false) {
      throw CustomError.badRequest("La caja seleccionada esta inactiva");
    }

    const existingSession =
      await this.cashPaymentSessionRepository.findActiveByTicketId(ticket.id);

    if (existingSession) {
      const existingShift = existingSession.cashRegisterShiftId
        ? await this.cashRegisterShiftRepository.findById(
            existingSession.cashRegisterShiftId,
          )
        : null;

      if (existingShift?.status === "open") {
        if (existingSession.moduloId !== moduloId) {
          throw CustomError.conflict(
            "Este boleto ya se esta cobrando en otra caja",
            { moduloId: existingSession.moduloId },
            "CASH_SESSION_IN_OTHER_POS",
          );
        }

        ensureShiftOperator(existingShift.openedByUserId, actor);

        await this.operationalLogsService.logEvent({
          scope: "payment",
          type: "cash_session_reused",
          source: "app",
          message: "Se reutilizo una sesion de cobro en efectivo que ya estaba activa.",
          projectId: ticket.proyecto,
          moduloId: modulo.id,
          ticketId: ticket.id,
          paymentSessionId: existingSession.id,
          flowId: ticket.id,
          metadata: {
            idBoleto: ticket.idBoleto,
            moduloIdentificador:
              String(modulo.identificador ?? "").trim() || undefined,
            moduloNombre: String(modulo.nombre ?? "").trim() || undefined,
            amountExpected: existingSession.amountExpected,
            amountReceived: existingSession.amountReceived,
          },
        });
        return existingSession;
      }

      if (existingSession.amountReceived > 0) {
        throw CustomError.conflict(
          "Este boleto tiene un cobro con efectivo en un turno cerrado; un administrador debe cancelarlo",
          { sessionId: existingSession.id },
          "CASH_SESSION_STALE_WITH_CASH",
        );
      }

      await this.cancelCashSession(
        existingSession,
        ticket,
        actor,
        "Turno cerrado; sesion reemplazada",
        true,
      );
    }

    const activeShift =
      await this.cashRegisterShiftRepository.findOpenByModuleId(modulo.id);

    if (!activeShift) {
      throw CustomError.badRequest(
        "La caja seleccionada no tiene un turno abierto",
      );
    }

    ensureShiftOperator(activeShift.openedByUserId, actor);

    let createdSession: CashPaymentSessionEntity;
    try {
      createdSession = await this.cashPaymentSessionRepository.create({
        ticketId: ticket.id,
        idBoleto: ticket.idBoleto,
        status: "pending_cash",
        amountExpected: ticket.monto,
        amountReceived: 0,
        changeAmount: 0,
        moduloId: modulo.id,
        moduloIdentificador: String(modulo.identificador ?? "").trim() || undefined,
        moduloNombre: String(modulo.nombre ?? "").trim() || undefined,
        deviceId: String(modulo.identificador ?? "").trim() || undefined,
        cashRegisterShiftId: activeShift.id,
        startedAt: Date.now(),
        completedAt: undefined,
        cancelledAt: undefined,
        events: [
          {
            type: "session_created",
            createdAt: Date.now(),
            payload: {
              ticketId: ticket.id,
              idBoleto: ticket.idBoleto,
              moduloId: modulo.id,
              moduloIdentificador:
                String(modulo.identificador ?? "").trim() || undefined,
              moduloNombre: String(modulo.nombre ?? "").trim() || undefined,
              deviceId:
                String(modulo.identificador ?? "").trim() || undefined,
              cashRegisterShiftId: activeShift.id,
            },
          },
        ],
      });
    } catch (error) {
      if (!(error instanceof UniqueConstraintError)) throw error;
      const concurrentSession =
        await this.cashPaymentSessionRepository.findActiveByTicketId(ticket.id);
      if (!concurrentSession) throw error;
      // Recheck the winning session before reusing it.
      const retriedSession: CashPaymentSessionEntity =
        await this.startCashSession(ticketId, moduloId, actor);
      return retriedSession;
    }

    await this.operationalLogsService.logEvent({
      scope: "payment",
      type: "cash_session_started",
      source: "app",
      message: "Se inicio una sesion de cobro en efectivo para el boleto escaneado.",
      projectId: ticket.proyecto,
      moduloId: modulo.id,
      ticketId: ticket.id,
      paymentSessionId: createdSession.id,
      flowId: ticket.id,
      metadata: {
        idBoleto: ticket.idBoleto,
        moduloIdentificador: createdSession.moduloIdentificador,
        moduloNombre: createdSession.moduloNombre,
        amountExpected: createdSession.amountExpected,
        cashRegisterShiftId: activeShift.id,
        startedByUserId: actor.userId,
        startedByUserName: actor.userName,
      },
    });

    return createdSession;
  }

  async registerCashInsertion(
    sessionId: string,
    amount: number,
    actor: CashPaymentActorContext,
    rawEvent?: Record<string, unknown>,
  ) {
    return registerCashInsertion(
      this.ticketRepository,
      this.cashPaymentSessionRepository,
      this.cashRegisterShiftRepository,
      this.cashPayments,
      this.operationalLogsService,
      this.transactions,
      sessionId,
      amount,
      actor,
      rawEvent,
    );
  }

  async cancelSession(
    sessionId: string,
    actor: CashPaymentActorContext,
    cancellationReason?: string,
  ) {
    const session = await this.cashPaymentSessionRepository.findById(sessionId);

    if (!session) {
      throw CustomError.notFound("Sesion de cobro no encontrada");
    }

    const ticket = await this.ticketRepository.findById(session.ticketId);
    if (!ticket) {
      throw CustomError.notFound("Ticket no encontrado");
    }

    ensureProjectAccess(ticket.proyecto, actor.allowedProjectIds);

    if (session.cashRegisterShiftId) {
      const activeShift = await this.cashRegisterShiftRepository.findById(
        session.cashRegisterShiftId,
      );
      if (activeShift) {
        ensureShiftOperator(activeShift.openedByUserId, actor);
      }
    }

    if (!isSessionActive(session.status)) {
      return session;
    }

    const reason = String(cancellationReason ?? "").trim();
    if (session.amountReceived > 0 && reason.length < 5) {
      throw CustomError.badRequest(
        "Captura un motivo de cancelacion cuando el cobro ya tiene efectivo registrado",
      );
    }

    return this.cancelCashSession(session, ticket, actor, reason);
  }

  async getSessionById(sessionId: string, allowedProjectIds: string[] = []) {
    const session = await this.cashPaymentSessionRepository.findById(sessionId);

    if (!session) {
      throw CustomError.notFound("Sesion de cobro no encontrada");
    }

    const ticket = await this.ticketRepository.findById(session.ticketId);
    if (!ticket) {
      throw CustomError.notFound("Ticket no encontrado");
    }

    ensureProjectAccess(ticket.proyecto, allowedProjectIds);

    return session;
  }

  private async cancelCashSession(
    session: CashPaymentSessionEntity,
    ticket: TicketEntity,
    actor: CashPaymentActorContext,
    reason: string,
    automatic = false,
  ) {
    const cancelledAt = Date.now();

    const updatedSession = await this.cashPaymentSessionRepository.update(
      session.id,
      {
        status: "cancelled",
        cancelledAt,
      },
    );

    if (!updatedSession) {
      throw CustomError.notFound("Sesion de cobro no encontrada");
    }

    await this.cashPaymentSessionRepository.appendEvent(updatedSession.id, {
      type: "session_cancelled",
      createdAt: cancelledAt,
      payload: {
        amountReceived: updatedSession.amountReceived,
        reason: reason || undefined,
        cancelledByUserId: actor.userId,
        cancelledByUserName: actor.userName,
        ...(automatic ? { automatic: true } : {}),
      },
    });

    const finalSession = await this.cashPaymentSessionRepository.findById(
      updatedSession.id,
    );

    if (!finalSession) {
      throw CustomError.notFound("Sesion de cobro no encontrada");
    }

    await this.operationalLogsService.logIncident({
      scope: "payment",
      type: "cash_session_cancelled",
      severity: finalSession.amountReceived > 0 ? "warning" : "info",
      source: "app",
      message:
        finalSession.amountReceived > 0
          ? "Se cancelo una sesion de cobro despues de registrar efectivo."
          : "Se cancelo una sesion de cobro antes de completar el pago.",
      projectId: ticket.proyecto,
      moduloId: finalSession.moduloId,
      ticketId: ticket.id,
      paymentSessionId: finalSession.id,
      flowId: ticket.id,
      metadata: {
        idBoleto: ticket.idBoleto,
        amountExpected: finalSession.amountExpected,
        amountReceived: finalSession.amountReceived,
        reason: reason || undefined,
        cancelledByUserId: actor.userId,
        cancelledByUserName: actor.userName,
      },
    });

    return finalSession;
  }
}
