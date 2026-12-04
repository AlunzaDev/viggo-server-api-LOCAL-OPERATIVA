import { buildTicketService } from "./parking.dependencies";
import { buildPensionPassService } from "./pension.dependencies";
import { adminHttpClient } from "../../infrastructure/admin/admin-http-client";
import { buildMobileCommandRepository, buildTransactionRunner } from "./repositories.dependencies";
import { MobileCommandScheduler } from "../../application/services/mobile/mobile-command.scheduler";
import { MobileCommandService } from "../../application/services/mobile/mobile-command.service";
import { buildLocalInstallationService } from "./installation.dependencies";

export const buildMobileCommandScheduler = () => {
  return new MobileCommandScheduler(
    new MobileCommandService(
      buildLocalInstallationService(),
      buildMobileCommandRepository(),
      buildTransactionRunner(),
      buildTicketService(),
      buildPensionPassService(),
      adminHttpClient,
    ),
  );
};
