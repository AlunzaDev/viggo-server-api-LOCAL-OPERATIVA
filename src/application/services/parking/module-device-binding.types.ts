import {
  ModuleDeviceConnectionAuditStatus,
  ModuleDeviceRuntimeConnectionStatus,
} from "../../../domain/entities/parking/module.entity";
import type { ReportedRelease } from "../release/reported-release";

export interface DeviceRegistrationPayload {
  fingerprint: string;
  cpuSerial?: string;
  machineId?: string;
  primaryMac?: string;
  ipAddress?: string;
  locationLabel?: string;
  hasActiveConnection?: boolean;
  deviceSecret?: string;
}

export interface ResolveDeviceBindingRequestPayload {
  fingerprint?: string;
  notes?: string;
}

export interface DeviceConnectionAuditPayload {
  fingerprint?: string;
  cpuSerial?: string;
  machineId?: string;
  primaryMac?: string;
  ipAddress?: string;
  locationLabel?: string;
  socketId?: string;
  status: ModuleDeviceConnectionAuditStatus;
  reason?: string;
}

export interface DeviceRuntimePayload {
  fingerprint?: string;
  socketId?: string;
  ipAddress?: string;
  locationLabel?: string;
  connectionStatus: ModuleDeviceRuntimeConnectionStatus;
  isConnected: boolean;
  isAuthorized: boolean;
  connectedAt?: Date;
  lastHeartbeatAt?: Date;
  lastDisconnectAt?: Date;
  message?: string;
  release?: ReportedRelease | null;
}

export type { ModuleFilters } from "../../../domain/datasources/parking/module.datasource";
