import { Router } from "express";
import { buildProyectoController } from "../../dependencies";
import { AuthMiddleware, validate } from "../../middlewares";
import { ProyectoListQuerySchema } from "../../../domain/dtos";

/** Read-only projection synchronized from ADMINISTRATIVO. */
export class ProyectoRoutes {
  static get routes(): Router {
    const router = Router();
    const controller = buildProyectoController();

    router.get(
      "/",
      AuthMiddleware.requireAuth,
      validate({ query: ProyectoListQuerySchema, errorCode: "BAD_REQUEST" }),
      controller.getProyectos,
    );
    router.get("/:id", AuthMiddleware.requireAuth, controller.getProyectoById);

    return router;
  }
}
