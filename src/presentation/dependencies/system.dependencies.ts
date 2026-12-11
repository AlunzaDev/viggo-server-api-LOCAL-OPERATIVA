import { UpdateStatusService } from "../../application/services/release/update-status.service";
import { appVersion } from "../../config";
import { UpdateReadinessPostgresRepository } from "../../infrastructure/repositories/system/update-readiness.repository.postgres";
import { SystemController } from "../routes/system/system.controller";
import { desiredReleaseService } from "./release.dependencies";

export const buildSystemController = () => new SystemController(
  new UpdateStatusService(new UpdateReadinessPostgresRepository(), desiredReleaseService, appVersion),
);
