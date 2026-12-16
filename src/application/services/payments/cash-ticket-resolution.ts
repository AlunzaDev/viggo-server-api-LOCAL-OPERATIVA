import type { ParkingFeeService } from "../parking/parking-fee.service";
import { CustomError } from "../../../domain/errors/custom.error";
import type { TicketRepository } from "../../../domain/repositories/parking/ticket.repository";
import type { CashPaymentSessionRepository } from "../../../domain/repositories/payments/cash-payment-session.repository";
import type { OperationalLogsService } from "../operational-logs/operational-logs.service";
import { ensureProjectAccess } from "./cash-payment-guards";

export async function resolveTicketFromQr(
  ticketRepository: TicketRepository,
  cashPaymentSessionRepository: CashPaymentSessionRepository,
  operationalLogsService: OperationalLogsService,
  fees: ParkingFeeService,
  qrValue: string,
  allowedProjectIds: string[],
) {
  const normalizedQrValue = String(qrValue ?? "").trim();

  if (!normalizedQrValue) {
    throw CustomError.badRequest("El QR del boleto es obligatorio");
  }

  const ticket =
    (await ticketRepository.findByIdBoleto(normalizedQrValue)) ||
    (await ticketRepository.findById(normalizedQrValue));

  if (!ticket) {
    await operationalLogsService.logIncident({
      scope: "payment",
      type: "qr_ticket_not_found",
      severity: "warning",
      source: "app",
      message: "Se intento cobrar un QR que no corresponde a un boleto disponible.",
      metadata: {
        qrValue: normalizedQrValue,
      },
    });
    throw CustomError.notFound("Ticket no encontrado");
  }

  ensureProjectAccess(ticket.proyecto, allowedProjectIds);

  if (ticket.pagado) {
    await operationalLogsService.logIncident({
      scope: "payment",
      type: "qr_ticket_already_paid",
      severity: "warning",
      source: "app",
      message: "Se escaneo un boleto que ya estaba marcado como pagado.",
      projectId: ticket.proyecto,
      ticketId: ticket.id,
      flowId: ticket.id,
      metadata: {
        qrValue: normalizedQrValue,
        idBoleto: ticket.idBoleto,
      },
    });
    throw CustomError.badRequest("El ticket ya fue pagado");
  }

  let currentTicket = ticket;

  if (ticket.horaConsulta <= 0 || ticket.monto <= 0) {
    const now = Date.now();
    // Same pricing as the app: the project's rate, or the legacy one while none is set.
    const quote = await fees.quote(ticket.proyecto, ticket.horaInicio, now);

    const updatedTicket = await ticketRepository.update(ticket.id, {
      horaConsulta: now,
      duracion: quote.duracion,
      monto: quote.monto,
      tarifaVersion: quote.tarifaVersion,
    });

    if (!updatedTicket) {
      throw CustomError.notFound("Ticket no encontrado");
    }

    currentTicket = updatedTicket;
  }

  const activeSession =
    await cashPaymentSessionRepository.findActiveByTicketId(
      currentTicket.id,
    );

  await operationalLogsService.logEvent({
    scope: "payment",
    type: "qr_ticket_resolved",
    source: "app",
    message: activeSession
      ? "El QR del boleto se resolvio y ya existia una sesion de cobro activa."
      : "El QR del boleto se resolvio correctamente para iniciar cobro.",
    projectId: currentTicket.proyecto,
    ticketId: currentTicket.id,
    paymentSessionId: activeSession?.id,
    flowId: currentTicket.id,
    metadata: {
      qrValue: normalizedQrValue,
      idBoleto: currentTicket.idBoleto,
      amountExpected: currentTicket.monto,
      hasActiveSession: Boolean(activeSession),
    },
  });

  return {
    ticket: currentTicket,
    hasActiveSession: Boolean(activeSession),
    activeSession,
  };
}
