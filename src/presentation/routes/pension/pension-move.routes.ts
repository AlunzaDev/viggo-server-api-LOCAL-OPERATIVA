import { Router } from "express";
import { buildPensionMoveController } from "../../dependencies";
import { CreatePensionMoveSchema, PensionMoveListQuerySchema, UpdatePensionMoveSchema } from "../../../domain/dtos";
import { AuthMiddleware, validate } from "../../middlewares";
import { AUTH_ROLES } from "../../../domain/constants";

export class PensionMoveRoutes {
  static get routes(): Router {
    const router = Router();

    const controller = buildPensionMoveController();
    const adminRoles = AuthMiddleware.requireRoles(
      AUTH_ROLES.ADMIN,
      AUTH_ROLES.SUPER,
    );
    const pensionMoveModuleAccess =
      AuthMiddleware.requireModules("pensionMoves");

    router.post(
      "/",
      AuthMiddleware.requireAuth,
      pensionMoveModuleAccess,
      validate({ body: CreatePensionMoveSchema }),
      controller.createPensionMove,
    );
    router.get(
      "/",
      AuthMiddleware.requireAuth,
      validate({ query: PensionMoveListQuerySchema }),
      controller.getPensionMoves,
    );
    router.get(
      "/pension-pass/:pensionPassId",
      AuthMiddleware.requireAuth,
      controller.getPensionMovesByPensionPass,
    );
    router.get(
      "/proyecto/:proyectoId",
      AuthMiddleware.requireAuth,
      controller.getPensionMovesByProyecto,
    );
    router.get("/:id", AuthMiddleware.requireAuth, controller.getPensionMoveById);
    router.patch(
      "/:id",
      AuthMiddleware.requireAuth,
      adminRoles,
      pensionMoveModuleAccess,
      validate({ body: UpdatePensionMoveSchema }),
      controller.updatePensionMove,
    );
    return router;
  }
}
