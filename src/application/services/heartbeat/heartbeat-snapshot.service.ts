import type { AdminHttpClient } from "../../../domain/ports/admin/admin-http-client";
import {
  DEVICE_HEARTBEAT_TIMEOUT_MS,
  resolveBindingStatus,
  resolveHeartbeatStatus,
  summarizeHeartbeat,
} from "@alunzadev/viggo-contracts";
import { envs, logger } from "../../../config";
import { ModuleRepository } from "../../../domain/repositories/parking/module.repository";
import { ProjectRepository } from "../../../domain/repositories/parking/project.repository";
import { InstallationIdentityService } from "../installation/installation-identity.service";
import { LocalInstallationService } from "../installation/local-installation.service";
import type { ReportedRelease } from "../release/reported-release";

const buildCloudUrl = (path: string) =>
  `${envs.ADMINISTRATIVO_API_URL.replace(/\/+$/, "")}${path}`;


export class HeartbeatSnapshotService {
  constructor(
    private readonly moduleRepository: ModuleRepository,
    private readonly projectRepository: ProjectRepository,
    private readonly installations: LocalInstallationService,
    private readonly adminHttp: AdminHttpClient,
    private readonly release: ReportedRelease | null = null,
  ) {}

  async buildSnapshot(proyectoId: string) {
    const proyecto = await this.projectRepository.findById(proyectoId);
    const modulos = await this.moduleRepository.getByProject(proyectoId);
    const now = Date.now();
    const installationId = await InstallationIdentityService.getInstallationId();
    const release = this.release;

    const modules = modulos.map((modulo) => {
      const runtime = modulo.deviceRuntime;
      const hasPendingBinding = modulo.deviceBindingRequests.some(
        (request) => request.status === "PENDING",
      );
      const lastHeartbeatAt = runtime?.lastHeartbeatAt?.getTime() ?? 0;
      const heartbeatStatus = resolveHeartbeatStatus(runtime, now);

      return {
        id: modulo.id,
        nombre: modulo.nombre,
        identificador: modulo.identificador,
        tipo: modulo.tipo,
        estado: modulo.estado,
        bindingStatus: resolveBindingStatus(Boolean(modulo.deviceBinding), hasPendingBinding),
        heartbeatStatus,
        message: runtime?.message ?? "",
        connectionStatus: runtime?.connectionStatus ?? "PENDING",
        isConnected: Boolean(runtime?.isConnected),
        isAuthorized: Boolean(runtime?.isAuthorized),
        socketId: runtime?.socketId ?? "",
        ipAddress: runtime?.ipAddress ?? "",
        locationLabel: runtime?.locationLabel ?? "",
        lastHeartbeatAt: lastHeartbeatAt || null,
        lastDisconnectAt: runtime?.lastDisconnectAt?.getTime() ?? null,
        connectedAt: runtime?.connectedAt?.getTime() ?? null,
        ...(runtime?.releaseVersion
          ? { release: { version: runtime.releaseVersion, platform: runtime.releasePlatform ?? "" } }
          : {}),
        deviceBinding: modulo.deviceBinding
          ? {
              fingerprint: modulo.deviceBinding.fingerprint,
              cpuSerial: modulo.deviceBinding.cpuSerial ?? "",
              machineId: modulo.deviceBinding.machineId ?? "",
              primaryMac: modulo.deviceBinding.primaryMac ?? "",
              boundAt: modulo.deviceBinding.boundAt?.getTime() ?? null,
              lastSeenAt: modulo.deviceBinding.lastSeenAt?.getTime() ?? null,
            }
          : null,
        deviceBindingRequests: modulo.deviceBindingRequests.map((request) => ({
          fingerprint: request.fingerprint,
          cpuSerial: request.cpuSerial ?? "",
          machineId: request.machineId ?? "",
          primaryMac: request.primaryMac ?? "",
          ipAddress: request.ipAddress ?? "",
          locationLabel: request.locationLabel ?? "",
          requestedAt: request.requestedAt?.getTime() ?? null,
          status: request.status,
          resolvedAt: request.resolvedAt?.getTime() ?? null,
          notes: request.notes ?? "",
        })),
        deviceConnectionAudit: modulo.deviceConnectionAudit
          ? {
              fingerprint: modulo.deviceConnectionAudit.fingerprint ?? "",
              socketId: modulo.deviceConnectionAudit.socketId ?? "",
              attemptedAt:
                modulo.deviceConnectionAudit.attemptedAt?.getTime() ?? null,
              ipAddress: modulo.deviceConnectionAudit.ipAddress ?? "",
              locationLabel: modulo.deviceConnectionAudit.locationLabel ?? "",
              status: modulo.deviceConnectionAudit.status,
              reason: modulo.deviceConnectionAudit.reason ?? "",
            }
          : null,
        remoteSupport: modulo.remoteSupport
          ? {
              provider: modulo.remoteSupport.provider,
              enabled: modulo.remoteSupport.enabled,
              deviceName: modulo.remoteSupport.deviceName ?? "",
              deviceId: modulo.remoteSupport.deviceId ?? "",
              groupId: modulo.remoteSupport.groupId ?? "",
              baseUrl: modulo.remoteSupport.baseUrl ?? "",
              supportUrl: modulo.remoteSupport.supportUrl ?? "",
              desktopUrl: modulo.remoteSupport.desktopUrl ?? "",
              terminalUrl: modulo.remoteSupport.terminalUrl ?? "",
              linkedAt: modulo.remoteSupport.linkedAt?.getTime() ?? null,
              updatedAt: modulo.remoteSupport.updatedAt?.getTime() ?? null,
            }
          : null,
        submodules: modulo.submodulos.map((submodulo) => ({
          id: submodulo.submoduloId,
          nombre: submodulo.nombre,
          tipo: submodulo.tipo,
          estado: submodulo.estado,
          identificador: submodulo.identificador ?? "",
          ip: submodulo.ip ?? "",
          mac: submodulo.mac ?? "",
          descripcion: submodulo.descripcion ?? "",
        })),
      };
    });

    const statuses = summarizeHeartbeat(modules.map((modulo) => modulo.heartbeatStatus));
    const lastHeartbeatAt = modules.reduce<number | null>((latest, modulo) => {
      if (!modulo.lastHeartbeatAt) return latest;
      if (!latest || modulo.lastHeartbeatAt > latest) return modulo.lastHeartbeatAt;
      return latest;
    }, null);

    return {
      project: {
        id: proyectoId,
        nombre: proyecto?.nombre ?? "",
        identificador: proyecto?.identificador ?? "",
      },
      snapshot: {
        proyectoId,
        generatedAt: now,
        source: "operativo-runtime",
        summary: {
          totalModules: modules.length,
          activeModules: modules.filter((modulo) => modulo.estado).length,
          onlineModules: statuses.online,
          offlineModules: statuses.offline,
          pendingModules: statuses.pending,
          submodules: modules.reduce((total, modulo) => total + modulo.submodules.length, 0),
          staleThresholdMs: DEVICE_HEARTBEAT_TIMEOUT_MS,
          lastHeartbeatAt,
        },
        modules,
        metadata: {
          installationId,
          projectName: proyecto?.nombre ?? "",
          projectIdentifier: proyecto?.identificador ?? "",
          ...(release ? { release } : {}),
        },
      },
    };
  }

  /** Sends the project's snapshot to ADMINISTRATIVO; true when accepted or when there is nowhere to send it. */
  async syncSnapshot(proyectoId: string): Promise<boolean> {
    try {
      const credentials = await InstallationIdentityService.getCloudCredentials();

      // Not linked yet: nothing to send, and nothing to retry.
      if (!credentials) return true;

      const { snapshot } = await this.buildSnapshot(proyectoId);
      const response = await this.adminHttp.request(buildCloudUrl("/api/sync/heartbeat-snapshot"), {
        method: "POST",
        headers: InstallationIdentityService.cloudHeaders(credentials),
        body: JSON.stringify(snapshot),
      });
      InstallationIdentityService.handleCloudResponse(response);

      if (!response.ok) {
        logger.warn("[OPERATIVO heartbeat] No se pudo sincronizar snapshot:", {
          proyectoId,
          status: response.status,
          statusText: response.statusText,
        });
      }
      return response.ok;
    } catch (error) {
      logger.warn("[OPERATIVO heartbeat] Error al sincronizar snapshot:", {
        proyectoId,
        reason: error instanceof Error ? error.message : String(error),
      });
      return false;
    }
  }
}
