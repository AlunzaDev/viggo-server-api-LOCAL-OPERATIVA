import { InstallationTokenCryptoService } from "../../infrastructure/installation/installation-token-crypto.service";
import { adminHttpClient } from "../../infrastructure/admin/admin-http-client";
import { buildLocalInstallationRepository, buildOutboxRepository } from "./repositories.dependencies";
import { InstallationController } from "../routes/installation/installation.controller";
import { LocalProjectScopeMiddleware } from "../middlewares/local-project-scope.middleware";
import { InstallationServiceFactory } from "./installation-service.factory";
import { LocalInstallationService } from "../../application/services/installation/local-installation.service";
import { InstallationLinkService } from "../../application/services/installation/installation-link.service";

export const buildLocalInstallationService = (): LocalInstallationService =>
  new LocalInstallationService(buildLocalInstallationRepository());

/** `onCloudLinked` runs once the cloud approved the link (e.g. to sync the configuration). */
export const buildInstallationController = (onCloudLinked?: () => void): InstallationController => {
  return new InstallationController(new InstallationLinkService(
    InstallationServiceFactory.create(buildLocalInstallationRepository()),
    buildOutboxRepository(),
    adminHttpClient,
    InstallationTokenCryptoService,
    onCloudLinked,
  ));
};

export const buildLocalProjectScopeMiddleware = (): LocalProjectScopeMiddleware =>
  new LocalProjectScopeMiddleware(buildLocalInstallationService());
