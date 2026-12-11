import { envs } from "./config";
import { buildConfigSyncScheduler } from "./presentation/dependencies/config.dependencies";
import { buildMonthlyFlushScheduler } from "./presentation/dependencies/monthly-flush.dependencies";
import { AppRoutes } from "./presentation/routes/routes";
import { Server } from "./presentation/server";
import { buildMobileCommandScheduler } from "./presentation/dependencies/mobile.dependencies";
import { buildOutboxScheduler } from "./presentation/dependencies/outbox.dependencies";
import { buildLocalRetentionScheduler } from "./presentation/dependencies/retention.dependencies";
import { buildDesiredReleaseScheduler } from "./presentation/dependencies/release.dependencies";
import { HeartbeatSnapshotPublisher } from "./application/services/heartbeat/heartbeat-snapshot.publisher";
import { InstallationIdentityService } from "./application/services/installation/installation-identity.service";
import { logger } from "./config/plugins/logger.plugin";

process.on("unhandledRejection", (reason) => {
    logger.error("[UNHANDLED REJECTION]", reason);
    process.exit(1);
});

process.on("uncaughtException", (error) => {
    logger.error("[UNCAUGHT EXCEPTION]", error);
    process.exit(1);
});

const bootstrap = async () => {
const configSyncScheduler = buildConfigSyncScheduler();
const monthlyFlushScheduler = buildMonthlyFlushScheduler();
const mobileCommandScheduler = buildMobileCommandScheduler();
const outboxScheduler = buildOutboxScheduler();
const localRetentionScheduler = buildLocalRetentionScheduler();
const desiredReleaseScheduler = buildDesiredReleaseScheduler();
const server = new Server({
  host: envs.HOST,
  port: envs.PORT,
  publicPath: envs.PUBLIC_PATH,
  webDistPath: envs.WEB_DIST_PATH,
  routes: AppRoutes.routes,
});

    await server.start();
    configSyncScheduler.start();
    mobileCommandScheduler.start();
    outboxScheduler.start();
    localRetentionScheduler.start();
    desiredReleaseScheduler.start();
    await monthlyFlushScheduler.start();
    // The linked project's module states reach ADMIN at least once a minute, even with no device activity.
    const credentials = await InstallationIdentityService.getCloudCredentials().catch(() => null);
    if (credentials) HeartbeatSnapshotPublisher.shared.watch(credentials.proyectoId);
    HeartbeatSnapshotPublisher.shared.start();
};

bootstrap().catch((error) => {
    logger.error("[STARTUP ERROR]", error);
    process.exit(1);
});
