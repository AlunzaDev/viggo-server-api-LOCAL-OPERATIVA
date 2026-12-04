import { Router } from "express";
import { buildCashTicketPaymentController } from "../../dependencies";
import { AuthMiddleware, validate } from "../../middlewares";
import {
  CancelCashSessionSchema, CashInsertionHeadersSchema, CashInsertionSchema,
  ResolveTicketQrSchema, StartCashSessionSchema,
} from "../../../domain/dtos";

export class CashTicketPaymentRoutes {
  static get routes(): Router {
    const router = Router();
    const controller = buildCashTicketPaymentController();
    const posModuleAccess = AuthMiddleware.requireModules(
      "cashPayments",
      "payments",
    );

    router.post(
      "/tickets/resolve-qr",
      AuthMiddleware.requireAuth,
      posModuleAccess,
      validate({ body: ResolveTicketQrSchema, errorCode: "BAD_REQUEST" }),
      controller.resolveTicketFromQr,
    );

    router.post(
      "/tickets/:ticketId/start",
      AuthMiddleware.requireAuth,
      posModuleAccess,
      validate({ body: StartCashSessionSchema, errorCode: "BAD_REQUEST" }),
      controller.startCashSession,
    );

    router.post(
      "/sessions/:sessionId/register-pos-amount",
      AuthMiddleware.requireAuth,
      posModuleAccess,
      validate({ body: CashInsertionSchema, headers: CashInsertionHeadersSchema, errorCode: "BAD_REQUEST" }),
      controller.registerCashInsertion,
    );

    router.post(
      "/sessions/:sessionId/insert-cash",
      AuthMiddleware.requireAuth,
      posModuleAccess,
      validate({ body: CashInsertionSchema, headers: CashInsertionHeadersSchema, errorCode: "BAD_REQUEST" }),
      controller.registerCashInsertion,
    );

    router.post(
      "/sessions/:sessionId/cancel",
      AuthMiddleware.requireAuth,
      posModuleAccess,
      validate({ body: CancelCashSessionSchema }),
      controller.cancelSession,
    );

    router.get(
      "/sessions/:sessionId",
      AuthMiddleware.requireAuth,
      posModuleAccess,
      controller.getSessionById,
    );

    return router;
  }
}
