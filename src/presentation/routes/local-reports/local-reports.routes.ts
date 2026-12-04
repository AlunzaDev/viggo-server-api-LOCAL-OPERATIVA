import { Router } from "express";
import { buildLocalReportsController } from "../../dependencies";
import { requireSyncAuth } from "../../middlewares/sync-auth.middleware";
import { validate } from "../../middlewares";
import { LocalHeartbeatQuerySchema, LocalReportQuerySchema } from "../../../domain/dtos";

export class LocalReportsRoutes {
  static get routes(): Router {
    const router = Router();
    const controller = buildLocalReportsController();

    router.use(requireSyncAuth);
    router.get("/snapshot", validate({ query: LocalReportQuerySchema }), controller.getSnapshot);
    router.get(
      "/heartbeat",
      controller.resolveHeartbeatProject,
      validate({ query: LocalHeartbeatQuerySchema, errorCode: "BAD_REQUEST" }),
      controller.getHeartbeat,
    );

    return router;
  }
}
