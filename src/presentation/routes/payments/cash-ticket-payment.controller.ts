import { Request, Response } from "express";
import {
  getAllowedProjectIdsFromRequest,
  getAuthenticatedRequestUser,
  isSuperAdminRequest,
} from "../../middlewares";
import { ErrorService } from "../../helpers/error.service";
import {
  CashPaymentActorContext,
  CashTicketPaymentService,
} from "../../../application/services/payments/cash-ticket-payment.service";
import type {
  CancelCashSessionDto, CashInsertionDto, ResolveTicketQrDto, StartCashSessionDto,
} from "../../../domain/dtos";

type AuthenticatedRequest = Request & { uid?: string };

export class CashTicketPaymentController {
  constructor(
    private readonly cashTicketPaymentService: CashTicketPaymentService,
  ) {}

  resolveTicketFromQr = async (req: Request, res: Response) => {
    try {
      const { qrValue } = req.body as ResolveTicketQrDto;

      const result = await this.cashTicketPaymentService.resolveTicketFromQr(
        qrValue,
        getAllowedProjectIdsFromRequest(req),
      );

      return res.status(200).json(result);
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  startCashSession = async (req: Request, res: Response) => {
    try {
      const ticketId = String(req.params.ticketId);
      const { moduloId } = req.body as StartCashSessionDto;

      const session = await this.cashTicketPaymentService.startCashSession(
        ticketId,
        moduloId,
        this.buildActorContext(req),
      );

      return res.status(201).json({ session });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  registerCashInsertion = async (req: Request, res: Response) => {
    try {
      const sessionId = String(req.params.sessionId);
      const idempotencyKey = String(req.headers["idempotency-key"]);
      const { amount, rawEvent } = req.body as CashInsertionDto;

      const session = await this.cashTicketPaymentService.registerCashInsertion(
        sessionId,
        amount,
        this.buildActorContext(req),
        { ...(rawEvent ?? {}), idempotencyKey },
      );

      return res.status(200).json({ session });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  cancelSession = async (req: Request, res: Response) => {
    try {
      const sessionId = String(req.params.sessionId);
      const { cancellationReason } = req.body as CancelCashSessionDto;
      const session = await this.cashTicketPaymentService.cancelSession(
        sessionId,
        this.buildActorContext(req),
        cancellationReason,
      );

      return res.status(200).json({ session });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  getSessionById = async (req: Request, res: Response) => {
    try {
      const sessionId = String(req.params.sessionId);
      const session =
        await this.cashTicketPaymentService.getSessionById(
          sessionId,
          getAllowedProjectIdsFromRequest(req),
        );

      return res.status(200).json({ session });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  private buildActorContext(req: Request): CashPaymentActorContext {
    const authRequest = req as AuthenticatedRequest;
    const authUser = getAuthenticatedRequestUser(req) as
      | (Record<string, unknown> & { nombre?: unknown; apellido?: unknown })
      | undefined;

    const fullName = [authUser?.nombre, authUser?.apellido]
      .map((value) => (typeof value === "string" ? value.trim() : ""))
      .filter(Boolean)
      .join(" ");

    return {
      userId: String(authRequest.uid ?? ""),
      userName: fullName || undefined,
      allowedProjectIds: getAllowedProjectIdsFromRequest(req),
      isSuperAdmin: isSuperAdminRequest(req),
    };
  }
}
