import { Request, Response } from "express";
import {
  getAllowedProjectIdsFromRequest,
  getAuthenticatedRequestUser,
  isSuperAdminRequest,
} from "../../middlewares";
import { ErrorService } from "../../helpers/error.service";
import {
  CashRegisterActorContext,
  CashRegisterService,
} from "../../../application/services/cash-register/cash-register.service";
import type { CashCountDto, CashMovementDto, CashShiftListQueryDto, OpenCashShiftDto } from "../../../domain/dtos";

type AuthenticatedRequest = Request & { uid?: string };

export class CashRegisterController {
  constructor(private readonly cashRegisterService: CashRegisterService) {}

  openShift = async (req: Request, res: Response) => {
    try {
      const { moduloId, openingAmount, notes } = req.body as OpenCashShiftDto;

      const result = await this.cashRegisterService.openShift(
        {
          moduloId,
          openingAmount,
          notes,
        },
        this.buildActorContext(req),
      );

      return res.status(201).json(result);
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  getActiveShiftByModule = async (req: Request, res: Response) => {
    try {
      const moduloId = String(req.params.moduloId);
      const detail = await this.cashRegisterService.getActiveShiftByModule(
        moduloId,
        this.buildActorContext(req),
      );

      return res.status(200).json({ detail });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  listShifts = async (req: Request, res: Response) => {
    try {
      const { includeSummary, ...filters } = req.query as unknown as CashShiftListQueryDto;

      const actor = this.buildActorContext(req);
      const result =
        includeSummary
          ? await this.cashRegisterService.listShiftSummaries(filters, actor)
          : await this.cashRegisterService.listShifts(filters, actor);

      return res.status(200).json(result);
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  getShiftsSummary = async (req: Request, res: Response) => {
    try {
      const { moduloId, status, dateFrom, dateTo } = req.query as unknown as CashShiftListQueryDto;

      const result = await this.cashRegisterService.getShiftsSummary(
        {
          moduloId, status, dateFrom, dateTo,
        },
        this.buildActorContext(req),
      );

      return res.status(200).json(result);
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  getShiftDetail = async (req: Request, res: Response) => {
    try {
      const shiftId = String(req.params.shiftId);
      const detail = await this.cashRegisterService.getShiftDetail(
        shiftId,
        this.buildActorContext(req),
      );

      return res.status(200).json(detail);
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  registerMovement = async (req: Request, res: Response) => {
    try {
      const shiftId = String(req.params.shiftId);
      const idempotencyKey = String(req.headers["idempotency-key"]);
      const { type, direction, concept, amount, notes, metadata } = req.body as CashMovementDto;

      const result = await this.cashRegisterService.registerMovement(
        shiftId,
        {
          idempotencyKey,
          type: type as never,
          direction: direction ? (direction as never) : undefined,
          concept,
          amount,
          notes, metadata,
        },
        this.buildActorContext(req),
      );

      return res.status(201).json(result);
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  saveCount = async (req: Request, res: Response) => {
    try {
      const shiftId = String(req.params.shiftId);
      const { denominations, notes } = req.body as CashCountDto;

      const result = await this.cashRegisterService.saveCount(
        shiftId,
        {
          denominations: denominations as Array<{
            label: string;
            value: number;
            quantity: number;
          }>,
          notes,
        },
        this.buildActorContext(req),
      );

      return res.status(201).json(result);
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  getCutPreview = async (req: Request, res: Response) => {
    try {
      const shiftId = String(req.params.shiftId);
      const preview = await this.cashRegisterService.getCutPreview(
        shiftId,
        this.buildActorContext(req),
      );

      return res.status(200).json({ preview });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  closeShift = async (req: Request, res: Response) => {
    try {
      const shiftId = String(req.params.shiftId);
      const { denominations, notes } = req.body as CashCountDto;

      const result = await this.cashRegisterService.closeShift(
        shiftId,
        {
          denominations: denominations as Array<{
            label: string;
            value: number;
            quantity: number;
          }>,
          notes,
        },
        this.buildActorContext(req),
      );

      return res.status(200).json(result);
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  private buildActorContext(req: Request): CashRegisterActorContext {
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
