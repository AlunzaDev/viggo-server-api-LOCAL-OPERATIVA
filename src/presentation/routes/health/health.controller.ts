import { ErrorService } from "../../helpers/error.service";
import { Request, Response } from "express";
import { HealthRepository } from "../../../domain/repositories/system/health.repository";
import { LocalInstallationService } from "../../../application/services/installation/local-installation.service";
import type { OutboxRepository } from "../../../domain/repositories/system/outbox.repository";
import { logger } from "../../../config/plugins/logger.plugin";

const deviceHeartbeatThresholdMs = 30_000;

const publicProjectErrorDetails = <T extends { lastSyncStatus: string | null; lastSyncError: string }>(snapshot: T): T => ({
  ...snapshot,
  lastSyncError: snapshot.lastSyncStatus === "failed" && snapshot.lastSyncError
    ? "No se pudo sincronizar la configuración"
    : snapshot.lastSyncError,
});

export class HealthController {
  constructor(
    private readonly health: HealthRepository,
    private readonly installations: LocalInstallationService,
    private readonly outbox: OutboxRepository,
    private readonly version: () => string = () => "",
  ) {}

  summary = async (_req: Request, res: Response) => {
    const [db, localProject, devices, outbox] = await Promise.all([
      this.health.getDatabaseHealth(),
      this.getLocalProjectSnapshot(),
      this.getDevicesSnapshot(),
      this.getOutboxSnapshot(),
    ]);
    const status =
      db.status === "ok" && localProject.status === "ok" && devices.status !== "down"
        ? "ok"
        : "degraded";
    const snapshot = {
      service: "viggo-operativo",
      version: this.version(),
      status,
      serverTime: Date.now(),
      db,
      localProject,
      devices,
      outbox,
    };
    if (status !== "ok") return ErrorService.send(res, 503, "El servicio está degradado", "SERVICE_UNAVAILABLE", { ...snapshot, localProject: publicProjectErrorDetails(localProject) });
    return res.status(200).json(snapshot);
  };

  db = async (_req: Request, res: Response) => {
    const db = await this.health.getDatabaseHealth();
    const snapshot = {
      service: "viggo-operativo",
      ...db,
    };
    if (db.status !== "ok") return ErrorService.send(res, 503, "Base de datos no disponible", "SERVICE_UNAVAILABLE", snapshot);
    return res.status(200).json(snapshot);
  };

  localProject = async (_req: Request, res: Response) => {
    const localProject = await this.getLocalProjectSnapshot();
    if (localProject.status !== "ok") return ErrorService.send(res, 503, "La instalacion operativa no esta vinculada a un proyecto", "LOCAL_PROJECT_NOT_LINKED", publicProjectErrorDetails(localProject));
    return res.status(200).json(localProject);
  };

  devices = async (_req: Request, res: Response) => {
    const devices = await this.getDevicesSnapshot();
    if (devices.status === "down") return ErrorService.send(res, 503, "Dispositivos no disponibles", "SERVICE_UNAVAILABLE", devices);
    return res.status(200).json(devices);
  };

  private async getOutboxSnapshot() {
    try {
      return await this.outbox.stats();
    } catch (error) {
      logger.warn("[OPERATIVO health] No se pudo leer la cola de eventos", { error });
      return null;
    }
  }

  private async getLocalProjectSnapshot() {
    const installation = await this.installations.findDefault();
    const linked = installation?.status === "linked" && Boolean(installation.proyectoId);
    return {
      status: linked ? "ok" : "down",
      installationId: installation?.installationId ?? "",
      proyectoId: installation?.proyectoId ?? "",
      proyectoNombre: installation?.proyectoNombre ?? "",
      linked,
      lastSyncAt: installation?.lastSyncAt ?? null,
      lastSyncStatus: installation?.lastSyncStatus ?? null,
      lastSyncError: installation?.lastSyncError ?? "",
    };
  }

  private async getDevicesSnapshot() {
    const now = Date.now();
    const { total, connected, stale } = await this.health.countDevices(
      new Date(now - deviceHeartbeatThresholdMs),
    );
    return {
      status: total === 0 ? "degraded" : connected > 0 ? "ok" : "down",
      totalBoundDevices: total,
      connectedDevices: connected,
      staleOrDisconnectedDevices: stale,
      heartbeatThresholdMs: deviceHeartbeatThresholdMs,
      serverTime: now,
    };
  }
}
