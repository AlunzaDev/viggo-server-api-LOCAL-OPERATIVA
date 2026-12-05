import { Router } from "express";
import { buildProjectController } from "../../dependencies";
import { AuthMiddleware, validate } from "../../middlewares";
import { ProjectListQuerySchema } from "../../../domain/dtos";

/** Read-only projection synchronized from ADMINISTRATIVO. */
export class ProjectRoutes {
  static get routes(): Router {
    const router = Router();
    const controller = buildProjectController();

    router.get(
      "/",
      AuthMiddleware.requireAuth,
      validate({ query: ProjectListQuerySchema, errorCode: "BAD_REQUEST" }),
      controller.getProjects,
    );
    router.get("/:id", AuthMiddleware.requireAuth, controller.getProjectById);

    return router;
  }
}
