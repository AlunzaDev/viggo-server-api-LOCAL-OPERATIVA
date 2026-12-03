import type { LocalInstallationRecord } from "../../entities/installation/local-installation.entity";
import type { LocalReportsSnapshotPayload } from "../../datasources/local-reports/local-reports.datasource";

export abstract class LocalReportsRepository {
  abstract getInstallation(): Promise<LocalInstallationRecord | null>;
  abstract getHealth(): Promise<unknown>;
  abstract getSnapshotData(payload: LocalReportsSnapshotPayload): Promise<Record<string, unknown>>;
}
