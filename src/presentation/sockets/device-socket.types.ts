import type { DesiredRelease } from "../../application/services/release/desired-release.service";
import type { RuntimeAccessTrackingPayload } from "../../domain/ports/parking/device-gateway";
export type { RuntimeAccessTrackingPayload, OpenBarrierCommandPayload, DeviceBindingUpdatedPayload } from "../../domain/ports/parking/device-gateway";
export interface OpenBarrierResponse {
  ok?: boolean;
  error?: string;
  code?: string;
  deviceSecret?: string;
  // Heartbeat only (LOCAL-OPERATIVA#25): what the device should run, null when nothing.
  desiredRelease?: DesiredRelease | null;
  // Heartbeat only: id of the update result now on record, so the device stops sending it.
  updateResultAck?: string;
}

export type DeviceRuntimeAccessEventName =
  | "barrier_opened"
  | "vehicle_passed"
  | "vehicle_timeout";

export interface DeviceRuntimeAccessEventPayload
  extends RuntimeAccessTrackingPayload {
  event: DeviceRuntimeAccessEventName;
  occurredAt: number;
  eventId?: string;
}

export interface DeviceIdentityPayload {
  cpu_serial?: string;
  machine_id?: string;
  primary_mac?: string;
  location_label?: string;
}

export interface AuthorizedDeviceConnection {
  socketId: string;
  fingerprint: string;
}

export type DeviceConnectionStatus = "APPROVED" | "PENDING" | "REJECTED";

export type DeviceRuntimeConnectionStatus =
  | "CONNECTED"
  | "DISCONNECTED"
  | "PENDING"
  | "REJECTED"
  | "MISMATCH";

export interface DeviceConnectionSession {
  socketId: string;
  moduloId: string;
  fingerprint: string;
  status: DeviceConnectionStatus;
  connectedAt: Date;
  lastSeenAt: Date;
}

export interface DeviceRegistrationEventPayload {
  moduleToken?: string;
  moduleId?: string;
  deviceFingerprint?: string;
  deviceIdentity?: DeviceIdentityPayload;
  deviceSecret?: string;
  // Version and platform the device runs, `{ version, platform }` (expendedora-viggo#1).
  release?: unknown;
  // How its last update ended, `{ id, status, from, to, reason }`, until acknowledged.
  updateResult?: unknown;
}

// Shared with ADMINISTRATIVO, which reads the same heartbeats from the cloud mirror.
export { DEVICE_HEARTBEAT_INTERVAL_MS, DEVICE_HEARTBEAT_TIMEOUT_MS } from "@alunzadev/viggo-contracts";
export const STALE_SESSION_SCAN_INTERVAL_MS = 15000;
