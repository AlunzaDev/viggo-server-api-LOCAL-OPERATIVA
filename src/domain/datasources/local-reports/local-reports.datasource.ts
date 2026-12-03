import type { LocalInstallationRecord } from "../../entities/installation/local-installation.entity";
export type LocalReportsSnapshotPayload = {
  proyectoId: string;
  from: number;
  to: number;
};

export abstract class LocalReportsDatasource {
  abstract getInstallation(): Promise<LocalInstallationRecord | null>;
  abstract getHealth(): Promise<unknown>;
  abstract getSnapshotData(payload: LocalReportsSnapshotPayload): Promise<Record<string, unknown>>;
}
