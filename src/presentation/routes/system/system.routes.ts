import { Router } from "express";
import { buildSystemController } from "../../dependencies/system.dependencies";
import { requireLocalNetwork } from "../../middlewares/local-network.middleware";

export class SystemRoutes {
  static get routes(): Router {
    const router = Router();
    const controller = buildSystemController();
    router.get("/update-status", requireLocalNetwork, controller.updateStatus);
    router.post("/update-result", requireLocalNetwork, controller.updateResult);
    return router;
  }
}
