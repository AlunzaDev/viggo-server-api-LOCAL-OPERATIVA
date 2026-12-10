import { Router } from "express";
import { buildTicketController } from "../../dependencies";
import { CreateTicketSchema, LegacyTicketCommandSchema, TicketListQuerySchema, UpdateTicketSchema } from "../../../domain/dtos";
import { AuthMiddleware, validate } from "../../middlewares";

export class TicketRoutes {
  static get routes(): Router {
    const router = Router();

    const controller = buildTicketController();
    const ticketModuleAccess = AuthMiddleware.requireModules("tickets");

    router.post(
      "/",
      AuthMiddleware.requireAuth,
      ticketModuleAccess,
      validate({ body: CreateTicketSchema, unknownBody: "ignore" }),
      controller.createTicket,
    );
    router.post(
      "/createTicket",
      AuthMiddleware.requireAuth,
      ticketModuleAccess,
      validate({ body: LegacyTicketCommandSchema, errorCode: "BAD_REQUEST" }),
      controller.createTicketLegacy,
    );
    router.get("/", AuthMiddleware.requireAuth, validate({ query: TicketListQuerySchema }), controller.getTickets);
    router.get(
      "/usuario/:usuarioId/activo",
      AuthMiddleware.requireAuth,
      controller.getActiveTicketByUser,
    );
    router.get(
      "/userHistoryTickets",
      AuthMiddleware.requireAuth,
      ticketModuleAccess,
      controller.getMyHistoryTickets,
    );
    router.get(
      "/currentTicket",
      AuthMiddleware.requireAuth,
      ticketModuleAccess,
      controller.getMyCurrentTicket,
    );
    router.get(
      "/usuario/:usuarioId",
      AuthMiddleware.requireAuth,
      validate({ query: TicketListQuerySchema }),
      controller.getTicketsByUser,
    );
    router.post(
      "/killTicket",
      AuthMiddleware.requireAuth,
      ticketModuleAccess,
      validate({ body: LegacyTicketCommandSchema, errorCode: "BAD_REQUEST" }),
      controller.killTicketLegacy,
    );
    router.get("/:id", AuthMiddleware.requireAuth, controller.getTicketById);
    router.patch(
      "/:id",
      AuthMiddleware.requireAuth,
      ticketModuleAccess,
      validate({ body: UpdateTicketSchema, unknownBody: "ignore" }),
      controller.updateTicket,
    );
    return router;
  }
}
