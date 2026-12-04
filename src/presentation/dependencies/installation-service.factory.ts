import { adminHttpClient } from "../../infrastructure/admin/admin-http-client";
import { InstallationTokenCryptoService } from "../../infrastructure/installation/installation-token-crypto.service";
import { LocalInstallationRepository } from "../../domain/repositories/installation/local-installation.repository";
import { InstallationIdentityService } from "../../application/services/installation/installation-identity.service";
import { LocalInstallationService } from "../../application/services/installation/local-installation.service";

export type InstallationServices = {
  localInstallationService: LocalInstallationService;
};

export class InstallationServiceFactory {
  static create(
    localInstallationRepository: LocalInstallationRepository,
  ): InstallationServices {
    const localInstallationService = new LocalInstallationService(
      localInstallationRepository,
    );
    InstallationIdentityService.configure(localInstallationService, adminHttpClient, InstallationTokenCryptoService);

    return {
      localInstallationService,
    };
  }
}
