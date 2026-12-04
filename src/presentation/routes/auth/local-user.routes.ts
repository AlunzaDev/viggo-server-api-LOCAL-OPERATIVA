import { buildLocalUserController } from "../../dependencies/auth.dependencies";
import { Router } from "express";
import { AUTH_ROLES } from "../../../domain/constants";
import { AuthMiddleware } from "../../middlewares";

export class LocalUserRoutes {
  static get routes(): Router {
    const router = Router();
    const controller = buildLocalUserController();
    router.use(
      AuthMiddleware.requireAuth,
      AuthMiddleware.requireRoles(AUTH_ROLES.ADMIN, AUTH_ROLES.SUPER),
      AuthMiddleware.requireModules("pensions", "pensionPasses"),
    );
    router.get("/", controller.list);
    router.get("/:id", controller.getById);
    return router;
  }
}
