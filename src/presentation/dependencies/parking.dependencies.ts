import { ModuloCrudService } from "../../application/services/parking/modulo-crud.service";
import { ModuloDeviceLifecycleService } from "../../application/services/parking/modulo-device-lifecycle.service";
import { HeartbeatSnapshotService } from "../../application/services/heartbeat/heartbeat-snapshot.service";
import { HeartbeatSnapshotPublisher } from "../../application/services/heartbeat/heartbeat-snapshot.publisher";
import { MeshCentralDeviceResolverService } from "../../infrastructure/remote-support/meshcentral-device-resolver.service";
import { MeshCentralSessionUrlService } from "../../infrastructure/remote-support/meshcentral-session-url.service";
import { passwordHasher } from "../../infrastructure/auth/password-hasher";
import { tokenSigner } from "../../infrastructure/auth/token-signer";
import { adminHttpClient } from "../../infrastructure/admin/admin-http-client";
import { barrierGateway, deviceBindingPublisher } from "./technical.dependencies";
import { buildOperationalLogsService } from "./operational-logs.dependencies";
import { buildModuloRepository, buildParkingRateRepository, buildProyectoRepository, buildTicketRepository } from "./repositories.dependencies";
import { RemoteSupportService } from "../../application/services/remote-support/remote-support.service";
import { ModuloController } from "../routes/parking/modulo.controller";
import { ProyectoController } from "../routes/parking/proyecto.controller";
import { TicketController } from "../routes/parking/ticket.controller";
import { ModuloService } from "../../application/services/parking/modulo.service";
import { ProyectoService } from "../../application/services/parking/proyecto.service";
import { TicketService } from "../../application/services/parking/ticket.service";
import { ParkingFeeService } from "../../application/services/parking/parking-fee.service";
import { ParkingRateService } from "../../application/services/parking/parking-rate.service";
import { buildLocalInstallationService } from "./installation.dependencies";

export const buildModuloService = (withRemoteSupport = false): ModuloService => {
  const modules = buildModuloRepository();
  const projects = buildProyectoRepository();
  const installations = buildLocalInstallationService();
  const resolver = withRemoteSupport ? new MeshCentralDeviceResolverService(modules, projects) : undefined;
  const sessions = withRemoteSupport ? new MeshCentralSessionUrlService(modules, projects) : undefined;
  const remoteSupport = resolver && sessions ? new RemoteSupportService(modules, projects, {
    resolveModuleDevice: (id) => resolver.resolveModuleDevice(id),
    createModuleSessionUrl: (id, viewMode) => sessions.createModuleSessionUrl(id, viewMode),
    createProjectSessionUrl: (id) => sessions.createProjectSessionUrl(id),
  }) : undefined;
  return new ModuloService(
    new ModuloCrudService(modules, projects),
    new ModuloDeviceLifecycleService(modules, passwordHasher),
    new HeartbeatSnapshotService(modules, projects, installations, adminHttpClient),
    deviceBindingPublisher,
    HeartbeatSnapshotPublisher.shared,
    remoteSupport,
  );
};

export const buildModuloController = (): ModuloController =>
  new ModuloController(buildModuloService(true));

export const buildProyectoController = (): ProyectoController => {
  const service = new ProyectoService(buildProyectoRepository());

  return new ProyectoController(service);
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
    buildProyectoRepository(),
    buildModuloRepository(),
    buildParkingFeeService(),
    tokenSigner,
    barrierGateway,
    buildOperationalLogsService(),
  );
};