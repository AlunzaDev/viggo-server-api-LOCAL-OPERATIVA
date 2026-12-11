import { ModuleCrudService } from "../../application/services/parking/module-crud.service";
import { ModuleDeviceLifecycleService } from "../../application/services/parking/module-device-lifecycle.service";
import { HeartbeatSnapshotService } from "../../application/services/heartbeat/heartbeat-snapshot.service";
import { HeartbeatSnapshotPublisher } from "../../application/services/heartbeat/heartbeat-snapshot.publisher";
import { operativoRelease } from "../../application/services/release/reported-release";
import { appVersion } from "../../config";
import { MeshCentralDeviceResolverService } from "../../infrastructure/remote-support/meshcentral-device-resolver.service";
import { MeshCentralSessionUrlService } from "../../infrastructure/remote-support/meshcentral-session-url.service";
import { passwordHasher } from "../../infrastructure/auth/password-hasher";
import { tokenSigner } from "../../infrastructure/auth/token-signer";
import { adminHttpClient } from "../../infrastructure/admin/admin-http-client";
import { barrierGateway, deviceBindingPublisher } from "./technical.dependencies";
import { buildOperationalLogsService } from "./operational-logs.dependencies";
import { buildModuleRepository, buildParkingRateRepository, buildProjectRepository, buildTicketRepository } from "./repositories.dependencies";
import { RemoteSupportService } from "../../application/services/remote-support/remote-support.service";
import { ModuleController } from "../routes/parking/module.controller";
import { ProjectController } from "../routes/parking/project.controller";
import { TicketController } from "../routes/parking/ticket.controller";
import { ModuleService } from "../../application/services/parking/module.service";
import { ProjectService } from "../../application/services/parking/project.service";
import { TicketService } from "../../application/services/parking/ticket.service";
import { ParkingFeeService } from "../../application/services/parking/parking-fee.service";
import { ParkingRateService } from "../../application/services/parking/parking-rate.service";
import { buildLocalInstallationService } from "./installation.dependencies";
import type { DeviceBindingPublisher } from "../../domain/ports/parking/device-gateway";

export const buildModuleService = (
  withRemoteSupport = false,
  bindingPublisher: DeviceBindingPublisher = deviceBindingPublisher,
): ModuleService => {
  const modules = buildModuleRepository();
  const projects = buildProjectRepository();
  const installations = buildLocalInstallationService();
  const resolver = withRemoteSupport ? new MeshCentralDeviceResolverService(modules, projects) : undefined;
  const sessions = withRemoteSupport ? new MeshCentralSessionUrlService(modules, projects) : undefined;
  const remoteSupport = resolver && sessions ? new RemoteSupportService(modules, projects, {
    resolveModuleDevice: (id) => resolver.resolveModuleDevice(id),
    createModuleSessionUrl: (id, viewMode) => sessions.createModuleSessionUrl(id, viewMode),
    createProjectSessionUrl: (id) => sessions.createProjectSessionUrl(id),
  }) : undefined;
  return new ModuleService(
    new ModuleCrudService(modules, projects),
    new ModuleDeviceLifecycleService(modules, passwordHasher),
    new HeartbeatSnapshotService(modules, projects, installations, adminHttpClient, operativoRelease(appVersion())),
    bindingPublisher,
    HeartbeatSnapshotPublisher.shared,
    remoteSupport,
  );
};

export const buildModuleController = (): ModuleController =>
  new ModuleController(buildModuleService(true));

export const buildProjectController = (): ProjectController => {
  const service = new ProjectService(buildProjectRepository());

  return new ProjectController(service);
};

export const buildTicketController = (): TicketController => {
  return new TicketController(buildTicketService());
};

export const buildParkingRateService = (): ParkingRateService =>
  new ParkingRateService(buildParkingRateRepository());

export const buildParkingFeeService = (): ParkingFeeService =>
  new ParkingFeeService(buildParkingRateRepository());

export const buildTicketService = (): TicketService => {
  return new TicketService(
    buildTicketRepository(),
    buildProjectRepository(),
    buildModuleRepository(),
    buildParkingFeeService(),
    tokenSigner,
    barrierGateway,
    buildOperationalLogsService(),
  );
};
