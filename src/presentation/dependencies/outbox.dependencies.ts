import { InstallationTokenCryptoService } from "../../infrastructure/installation/installation-token-crypto.service";
import { adminHttpClient } from "../../infrastructure/admin/admin-http-client";
import { buildOutboxRepository } from "./repositories.dependencies";
import { OutboxPublisherService } from "../../application/services/outbox/outbox-publisher.service";
import { OutboxScheduler } from "../../application/services/outbox/outbox.scheduler";
import { buildLocalInstallationService } from "./installation.dependencies";

/** The outbox only exists in Postgres (events are written by database triggers). */
export const buildOutboxScheduler = (): OutboxScheduler => {
  const repository = buildOutboxRepository();
  const publisher = new OutboxPublisherService(repository, buildLocalInstallationService(), adminHttpClient, InstallationTokenCryptoService);
  return new OutboxScheduler(publisher, (before) => repository.purgeSentBefore(before));
};
