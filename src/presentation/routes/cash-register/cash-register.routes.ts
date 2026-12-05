import { Router } from "express";
import { buildCashRegisterController } from "../../dependencies";
import { AuthMiddleware, validate } from "../../middlewares";
import {
  CashCountSchema, CashMovementHeadersSchema, CashMovementSchema, CashShiftListQuerySchema, OpenCashShiftSchema,
} from "../../../domain/dtos";

export class CashRegisterRoutes {
  static get routes(): Router {
    const router = Router();
    const controller = buildCashRegisterController();
    const moduleAccess = AuthMiddleware.requireModules("cashPayments", "payments");

    router.post(
      "/shifts/open",
      AuthMiddleware.requireAuth,
      moduleAccess,
      validate({ body: OpenCashShiftSchema, errorCode: "BAD_REQUEST" }),
      controller.openShift,
    );

    router.get(
      "/shifts/active/:moduloId",
      AuthMiddleware.requireAuth,
      moduleAccess,
      controller.getActiveShiftByModule,
    );

    router.get(
      "/shifts",
      AuthMiddleware.requireAuth,
      moduleAccess,
      validate({ query: CashShiftListQuerySchema }),
      controller.listShifts,
    );

    router.get(
      "/shifts/stats/summary",
      AuthMiddleware.requireAuth,
      moduleAccess,
      validate({ query: CashShiftListQuerySchema }),
      controller.getShiftsSummary,
    );

    router.get(
      "/shifts/:shiftId",
      AuthMiddleware.requireAuth,
      moduleAccess,
      controller.getShiftDetail,
    );

    router.post(
      "/shifts/:shiftId/movements",
      AuthMiddleware.requireAuth,
      moduleAccess,
      validate({ body: CashMovementSchema, headers: CashMovementHeadersSchema, errorCode: "BAD_REQUEST" }),
      controller.registerMovement,
    );

    router.post(
      "/shifts/:shiftId/counts",
      AuthMiddleware.requireAuth,
      moduleAccess,
      validate({ body: CashCountSchema, errorCode: "BAD_REQUEST" }),
      controller.saveCount,
    );

    router.get(
      "/shifts/:shiftId/cut-preview",
      AuthMiddleware.requireAuth,
      moduleAccess,
      controller.getCutPreview,
    );

    router.post(
      "/shifts/:shiftId/close",
      AuthMiddleware.requireAuth,
      moduleAccess,
      validate({ body: CashCountSchema, errorCode: "BAD_REQUEST" }),
      controller.closeShift,
    );

    return router;
  }
}
