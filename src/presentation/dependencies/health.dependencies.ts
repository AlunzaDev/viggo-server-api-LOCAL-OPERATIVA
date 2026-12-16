import { buildHealthRepository, buildOutboxRepository } from "./repositories.dependencies";
import { HealthController } from "../routes/health/health.controller";
import { buildLocalInstallationService } from "./installation.dependencies";
import { appVersion } from "../../config";

export const buildHealthController = (): HealthController =>
  new HealthController(
    buildHealthRepository(),
    buildLocalInstallationService(),
    buildOutboxRepository(),
    appVersion,
  );
