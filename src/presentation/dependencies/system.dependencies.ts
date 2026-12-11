import { UpdateStatusService } from "../../application/services/release/update-status.service";
import { appVersion } from "../../config";
import { UpdateReadinessPostgresRepository } from "../../infrastructure/repositories/system/update-readiness.repository.postgres";
import { SystemController } from "../routes/system/system.controller";
import { desiredReleaseService } from "./release.dependencies";
import { UpdateResultService } from "../../application/services/release/update-result.service";
import { buildOperationalLogsService } from "./operational-logs.dependencies";

export const buildSystemController = () => new SystemController(
  new UpdateStatusService(new UpdateReadinessPostgresRepository(), desiredReleaseService, appVersion),
  new UpdateResultService(buildOperationalLogsService()),
);
