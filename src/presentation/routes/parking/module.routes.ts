import { Router } from "express";
import { AUTH_ROLES } from "../../../domain/constants";
import { buildModuleController } from "../../dependencies";
import { ModuleListQuerySchema } from "../../../domain/dtos";
import { AuthMiddleware, validate } from "../../middlewares";

export class ModuleRoutes {
  static get routes(): Router {
    const router = Router();
    const controller = buildModuleController();
    const localAdmin = AuthMiddleware.requireRoles(
      AUTH_ROLES.ADMIN,
      AUTH_ROLES.SUPER,
    );
    const moduleAccess = AuthMiddleware.requireModules("modules");

    router.get("/", AuthMiddleware.requireAuth, validate({ query: ModuleListQuerySchema }), controller.getModules);
    router.get(
      "/pending-device-bindings",
      AuthMiddleware.requireAuth,
      localAdmin,
      moduleAccess,
      controller.getPendingBindings,
    );
    router.get(
      "/proyecto/:proyectoId",
      AuthMiddleware.requireAuth,
      validate({ query: ModuleListQuerySchema }),
      controller.getModulesByProject,
    );
    router.get(
      "/identificador/:identificador",
      AuthMiddleware.requireAuth,
      controller.getModuleByIdentificador,
    );
    router.get(
      "/:id/submodulos",
      AuthMiddleware.requireAuth,
      controller.getSubmodules,
    );
    router.get("/:id", AuthMiddleware.requireAuth, controller.getModuleById);

    router.patch(
      "/:id/device-binding/reset",
      AuthMiddleware.requireAuth,
      localAdmin,
      moduleAccess,
      controller.resetDeviceBinding,
    );
    router.patch(
      "/:id/device-binding/approve",
      AuthMiddleware.requireAuth,
      localAdmin,
      moduleAccess,
      controller.approveDeviceBindingRequest,
    );
    router.patch(
      "/:id/device-binding/reject",
      AuthMiddleware.requireAuth,
      localAdmin,
      moduleAccess,
      controller.rejectDeviceBindingRequest,
    );
    router.patch(
      "/:id/device-binding/pending",
      AuthMiddleware.requireAuth,
      localAdmin,
      moduleAccess,
      controller.reopenDeviceBindingRequest,
    );
    router.post(
      "/remote-support/session-url",
      AuthMiddleware.requireAuth,
      localAdmin,
      moduleAccess,
      controller.createProjectRemoteSupportSessionUrl,
    );
    router.post(
      "/:id/remote-support/resolve-device",
      AuthMiddleware.requireAuth,
      localAdmin,
      moduleAccess,
      controller.resolveRemoteSupportDevice,
    );
    router.post(
      "/:id/remote-support/session-url",
      AuthMiddleware.requireAuth,
      localAdmin,
      moduleAccess,
      controller.createRemoteSupportSessionUrl,
    );

    return router;
  }
}
