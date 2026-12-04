import { Router } from "express";
import { buildPensionController } from "../../dependencies";
import { AuthMiddleware, validate } from "../../middlewares";
import { PensionListQuerySchema } from "../../../domain/dtos";

/** Read-only plans synchronized from ADMINISTRATIVO. */
export class PensionRoutes {
  static get routes(): Router {
    const router = Router();
    const controller = buildPensionController();

    router.get(
      "/",
      AuthMiddleware.requireAuth,
      validate({ query: PensionListQuerySchema, errorCode: "BAD_REQUEST" }),
      controller.getPensiones,
    );
    router.get(
      "/proyecto/:proyectoId",
      AuthMiddleware.requireAuth,
      controller.getPensionesByProyecto,
    );
    router.get("/:id", AuthMiddleware.requireAuth, controller.getPensionById);

    return router;
  }
}
