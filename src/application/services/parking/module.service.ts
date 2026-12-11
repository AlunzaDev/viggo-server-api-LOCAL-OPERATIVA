import type { DeviceBindingPublisher } from "../../../domain/ports/parking/device-gateway";
import type { ModuleListQueryDto } from "../../../domain/dtos/parking/module-list-query.dto";
import { canAccessProject, type ProjectAccess } from "../../../domain/entities/auth/project-access";
import { ModuleEntity } from "../../../domain/entities/parking/module.entity";
import { CustomError } from "../../../domain/errors/custom.error";
import {
  DeviceConnectionAuditPayload,
  DeviceRegistrationPayload,
  DeviceRuntimePayload,
  ModuleFilters,
  ResolveDeviceBindingRequestPayload,
} from "./module-device-binding.types";
import { HeartbeatSnapshotService } from "../heartbeat/heartbeat-snapshot.service";
import { HeartbeatSnapshotPublisher } from "../heartbeat/heartbeat-snapshot.publisher";
import { ModuleCrudService } from "./module-crud.service";
import { ModuleDeviceLifecycleService } from "./module-device-lifecycle.service";
import type { RemoteSupportService } from "../remote-support/remote-support.service";
import { logger } from "../../../config";
import type { ReportedRelease } from "../release/reported-release";

/** Lowercase without accents, for the free-text search. */
const normalizeText = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

export type DeviceBindingResolution = "RESET" | "APPROVED" | "REJECTED" | "PENDING";

export class ModuleService {
  constructor(
    private readonly queryService: ModuleCrudService,
    private readonly deviceLifecycleService: ModuleDeviceLifecycleService,
    private readonly heartbeatSnapshotService: HeartbeatSnapshotService,
    private readonly bindingPublisher: DeviceBindingPublisher,
    private readonly snapshots: HeartbeatSnapshotPublisher,
    private readonly remoteSupport?: RemoteSupportService,
  ) {
    this.snapshots.useSender((proyectoId) => this.heartbeatSnapshotService.syncSnapshot(proyectoId));
  }

  getModules(): Promise<ModuleEntity[]> {
    return this.queryService.getModules();
  }

  getModulesWithPendingDeviceBindingRequests(): Promise<ModuleEntity[]> {
    return this.queryService.getModulesWithPendingDeviceBindingRequests();
  }

  getModulesFiltered(filters: ModuleFilters): Promise<ModuleEntity[]> {
    return this.queryService.getModulesFiltered(filters);
  }

  getModuleById(id: string): Promise<ModuleEntity> {
    return this.queryService.getModuleById(id);
  }

  getModuleByIdentificador(identificador: string): Promise<ModuleEntity> {
    return this.queryService.getModuleByIdentificador(identificador);
  }

  getSubmodules(id: string) {
    return this.queryService.getSubmodules(id);
  }

  validateDeviceRegistration(
    id: string,
    device: DeviceRegistrationPayload,
  ): Promise<{ modulo: ModuleEntity; issuedDeviceSecret?: string }> {
    return this.deviceLifecycleService.validateDeviceRegistration(id, device);
  }

  approveDeviceBindingRequest(
    id: string,
    payload: ResolveDeviceBindingRequestPayload,
  ): Promise<ModuleEntity> {
    return this.withHeartbeatSync(
      this.deviceLifecycleService.approveDeviceBindingRequest(id, payload),
      true,
    );
  }

  rejectDeviceBindingRequest(
    id: string,
    payload: ResolveDeviceBindingRequestPayload,
  ): Promise<ModuleEntity> {
    return this.withHeartbeatSync(
      this.deviceLifecycleService.rejectDeviceBindingRequest(id, payload),
      true,
    );
  }

  reopenDeviceBindingRequest(
    id: string,
    payload: ResolveDeviceBindingRequestPayload,
  ): Promise<ModuleEntity> {
    return this.withHeartbeatSync(
      this.deviceLifecycleService.reopenDeviceBindingRequest(id, payload),
      true,
    );
  }

  recordDeviceConnectionAudit(
    id: string,
    payload: DeviceConnectionAuditPayload,
  ): Promise<ModuleEntity> {
    return this.deviceLifecycleService.recordDeviceConnectionAudit(id, payload);
  }

  updateDeviceRuntime(
    id: string,
    payload: DeviceRuntimePayload,
  ): Promise<ModuleEntity> {
    return this.withHeartbeatSync(
      this.deviceLifecycleService.updateDeviceRuntime(id, payload),
    );
  }

  recordAuthorizedHeartbeat(
    id: string,
    payload: DeviceRegistrationPayload & { socketId?: string; message?: string; release?: ReportedRelease | null },
  ): Promise<ModuleEntity> {
    return this.withHeartbeatSync(
      this.deviceLifecycleService.recordAuthorizedHeartbeat(id, payload),
    );
  }

  resetDeviceBinding(id: string): Promise<ModuleEntity> {
    return this.withHeartbeatSync(this.deviceLifecycleService.resetDeviceBinding(id), true);
  }

  getHeartbeatSnapshot(proyectoId: string) {
    return this.heartbeatSnapshotService.buildSnapshot(proyectoId);
  }

  /** Modules of the user's parkings matching the filters and the free text. */
  async listModules(query: ModuleListQueryDto, access: ProjectAccess): Promise<ModuleEntity[]> {
    if (query.proyecto) this.ensureAccess(access, query.proyecto);
    const scope = access.all ? undefined : access.allowed;
    // With one parking in scope the parking must exist (as when it is asked explicitly).
    const proyecto = query.proyecto || (scope?.length === 1 ? scope[0] : undefined);
    const modulos = await this.queryService.getModulesFiltered({ proyecto, proyectos: scope, tipos: query.tipos, estado: query.estado });
    if (!query.search) return modulos;
    const search = normalizeText(query.search);
    return modulos.filter((modulo) =>
      [modulo.nombre, modulo.identificador, modulo.descripcion ?? "", modulo.tipo].some((value) => normalizeText(String(value ?? "")).includes(search)));
  }

  async pendingBindings(access: ProjectAccess): Promise<ModuleEntity[]> {
    return (await this.queryService.getModulesWithPendingDeviceBindingRequests()).filter((modulo) => canAccessProject(access, modulo.proyecto));
  }

  /** A module of a parking the user can see (404 if it does not exist, 403 if not theirs). */
  async getAccessibleModule(id: string, access: ProjectAccess): Promise<ModuleEntity> {
    const modulo = await this.queryService.getModuleById(id);
    this.ensureAccess(access, modulo.proyecto);
    return modulo;
  }

  async getAccessibleByIdentificador(identificador: string, access: ProjectAccess): Promise<ModuleEntity> {
    const modulo = await this.queryService.getModuleByIdentificador(identificador);
    this.ensureAccess(access, modulo.proyecto);
    return modulo;
  }

  async getAccessibleSubmodules(id: string, access: ProjectAccess) {
    const modulo = await this.getAccessibleModule(id, access);
    return this.queryService.getSubmodules(modulo.id);
  }

  /**
   * Resolves a device binding request and tells the connected devices. Once approved, the
   * device is also looked up in remote support (in the background).
   */
  async resolveDeviceBinding(id: string, status: DeviceBindingResolution, payload: { fingerprint?: string; notes?: string }, access: ProjectAccess) {
    await this.getAccessibleModule(id, access);
    return this.applyDeviceBindingResolution(id, status, payload);
  }

  async applyDeviceBindingResolution(id: string, status: DeviceBindingResolution, payload: { fingerprint?: string; notes?: string }) {
    const modulo = status === "RESET"
      ? await this.resetDeviceBinding(id)
      : status === "APPROVED"
        ? await this.approveDeviceBindingRequest(id, payload)
        : status === "REJECTED"
          ? await this.rejectDeviceBindingRequest(id, payload)
          : await this.reopenDeviceBindingRequest(id, payload);

    await this.bindingPublisher.publish({
      moduleId: modulo.id,
      fingerprint: payload.fingerprint,
      status,
      reason: `${status}_DEVICE_BINDING`,
      timestamp: new Date().toISOString(),
    });

    if (status === "APPROVED" && this.remoteSupport) {
      void this.remoteSupport
        .resolveModuleDevice(id)
        .then((result) => {
          if (result.resolved && result.modulo) this.snapshots.moduleUpdated(result.modulo, true);
        })
        .catch((error) => {
          logger.warn("[OPERATIVO remote-support] No se pudo resolver el dispositivo remoto:", {
            moduleId: id,
            reason: error instanceof Error ? error.message : String(error),
          });
        });
    }
    return modulo;
  }

  /** Finds the module's device in remote support; on success ADMIN gets the new state. */
  async resolveRemoteSupportDevice(id: string, access: ProjectAccess) {
    const remoteSupport = this.requireRemoteSupport();
    await this.getAccessibleModule(id, access);
    const result = await remoteSupport.resolveModuleDevice(id);
    if (result.resolved && result.modulo) this.snapshots.moduleUpdated(result.modulo, true);
    return result;
  }

  async createRemoteSupportSessionUrl(id: string, viewMode: unknown, access: ProjectAccess) {
    const remoteSupport = this.requireRemoteSupport();
    await this.getAccessibleModule(id, access);
    return remoteSupport.createModuleSessionUrl(id, viewMode);
  }

  async createProjectRemoteSupportSessionUrl(projectId: string, access: ProjectAccess) {
    const remoteSupport = this.requireRemoteSupport();
    if (!projectId) throw CustomError.badRequest("projectId es requerido");
    this.ensureAccess(access, projectId);
    return remoteSupport.createProjectSessionUrl(projectId);
  }

  private requireRemoteSupport() {
    if (!this.remoteSupport) throw CustomError.serviceUnavailable("Servicio de soporte remoto no disponible");
    return this.remoteSupport;
  }

  private ensureAccess(access: ProjectAccess, projectId: string) {
    if (!canAccessProject(access, projectId)) throw CustomError.forbidden("No tienes permisos para realizar esta acción");
  }

  /** Tells the snapshot publisher; it decides when ADMINISTRATIVO hears about it (LOCAL-OPERATIVA#27). */
  private async withHeartbeatSync(promise: Promise<ModuleEntity>, force = false) {
    const modulo = await promise;
    this.snapshots.moduleUpdated(modulo, force);
    return modulo;
  }
}
