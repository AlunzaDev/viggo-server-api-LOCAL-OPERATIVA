import type { LocalInstallationRecord } from "../../entities/installation/local-installation.entity";
import type { ProjectEntity } from "../../entities/parking/project.entity";
import type {
  LinkLocalProjectPayload,
  LocalInstallationSyncStatePayload,
} from "../../datasources/installation/local-installation.datasource";

export abstract class LocalInstallationRepository {
  abstract findDefault(): Promise<LocalInstallationRecord | null>;
  abstract upsertRequest(payload: Record<string, unknown>): Promise<LocalInstallationRecord>;
  abstract upsertProject(id: string, payload: Record<string, unknown>): Promise<ProjectEntity | null>;
  abstract findProjectById(id: string): Promise<ProjectEntity | null>;
  abstract linkProject(payload: LinkLocalProjectPayload): Promise<LocalInstallationRecord>;
  abstract updateSyncState(payload: LocalInstallationSyncStatePayload): Promise<LocalInstallationRecord>;
}
