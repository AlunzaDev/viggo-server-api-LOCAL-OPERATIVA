import type { LocalInstallationRecord } from "../../entities/installation/local-installation.entity";
import type { ProyectoEntity } from "../../entities/parking/proyecto.entity";

export type LinkLocalProjectPayload = {
  proyectoId: string;
  proyectoNombre: string;
  proyectoIdentificador: string;
  source: "env" | "cloudApproval";
  cloudRequestId: string;
  encryptedSyncToken?: string;
};

export type LocalInstallationSyncStatePayload = {
  lastConfigurationVersion?: number | null;
  lastAccessVersion?: number | null;
  lastSyncAt: number;
  lastSyncStatus: "success" | "success_with_warnings" | "failed";
  lastSyncError?: string;
};

export abstract class LocalInstallationDatasource {
  abstract findDefault(): Promise<LocalInstallationRecord | null>;
  abstract upsertRequest(payload: Record<string, unknown>): Promise<LocalInstallationRecord>;
  abstract upsertProject(id: string, payload: Record<string, unknown>): Promise<ProyectoEntity | null>;
  abstract findProjectById(id: string): Promise<ProyectoEntity | null>;
  abstract linkProject(payload: LinkLocalProjectPayload): Promise<LocalInstallationRecord>;
  abstract updateSyncState(payload: LocalInstallationSyncStatePayload): Promise<LocalInstallationRecord>;
}
