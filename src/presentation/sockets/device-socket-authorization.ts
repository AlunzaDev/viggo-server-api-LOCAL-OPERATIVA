import type { Socket } from "socket.io";
import { CustomError } from "../../domain/errors/custom.error";
import type { OperationalLogsService } from "../../application/services/operational-logs/operational-logs.service";
import type { ModuleService } from "../../application/services/parking/module.service";
import type { DeviceSessionRegistry } from "./device-session-registry";
import { DEVICE_HEARTBEAT_TIMEOUT_MS, type OpenBarrierCommandPayload } from "./device-socket.types";
import { logger } from "../../config/plugins/logger.plugin";

export async function assertAuthorizedConnection(
  moduleService: ModuleService,
  registry: DeviceSessionRegistry,
  operationalLogsService: OperationalLogsService,
  moduloId: string,
  socketId: string,
  fingerprint: string,
): Promise<void> {
  const modulo = await moduleService.getModuleById(moduloId);
  const approvedFingerprint = String(
    modulo.deviceBinding?.fingerprint ?? "",
  ).trim().toLowerCase();

  if (!approvedFingerprint) {
    registry.deleteAuthorizedConnection(moduloId);
    logger.warn(
      "Authorized connection invalidated: module has no approved device",
      {
        moduloId,
        socketId,
        fingerprint,
      },
    );
    await operationalLogsService.logIncident({
      scope: "device",
      type: "authorized_device_missing",
      severity: "warning",
      moduloId,
      source: "system",
      message: "El modulo ya no tiene un dispositivo aprobado para esa sesion autorizada.",
      metadata: {
        socketId,
        fingerprint,
      },
    });
    throw CustomError.forbidden(
      "El modulo no tiene un dispositivo aprobado",
      { moduloId, socketId },
      "MODULE_HAS_NO_APPROVED_DEVICE",
    );
  }

  if (approvedFingerprint !== fingerprint) {
    registry.deleteAuthorizedConnection(moduloId);
    logger.warn("Authorized connection invalidated: fingerprint mismatch", {
      moduloId,
      socketId,
      connectedFingerprint: fingerprint,
      approvedFingerprint,
    });
    await operationalLogsService.logIncident({
      scope: "device",
      type: "device_identity_mismatch",
      severity: "critical",
      moduloId,
      source: "system",
      message: "La huella del dispositivo conectado ya no coincide con la aprobada en el modulo.",
      metadata: {
        socketId,
        connectedFingerprint: fingerprint,
        approvedFingerprint,
      },
    });
    throw CustomError.forbidden(
      "El dispositivo conectado ya no coincide con el dispositivo aprobado",
      { moduloId, socketId, fingerprint, approvedFingerprint },
      "AUTHORIZED_DEVICE_MISMATCH",
    );
  }

  const approvedSession = registry.getSession(socketId);
  if (
    approvedSession &&
    Date.now() - approvedSession.lastSeenAt.getTime() > DEVICE_HEARTBEAT_TIMEOUT_MS
  ) {
    registry.deleteAuthorizedConnection(moduloId);
    registry.deleteSession(socketId);
    await moduleService.updateDeviceRuntime(moduloId, {
      fingerprint,
      socketId,
      connectionStatus: "DISCONNECTED",
      isConnected: false,
      isAuthorized: true,
      lastDisconnectAt: new Date(),
      message: "La sesion expiro por falta de heartbeat",
    });
    await operationalLogsService.logIncident({
      scope: "device",
      type: "authorized_session_expired",
      severity: "critical",
      moduloId,
      source: "system",
      message: "La sesion autorizada expiro por inactividad y heartbeat vencido.",
      metadata: {
        socketId,
        fingerprint,
        timeoutMs: DEVICE_HEARTBEAT_TIMEOUT_MS,
      },
    });
    throw CustomError.forbidden(
      "La sesion autorizada expiro por inactividad",
      { moduloId, socketId, fingerprint },
      "AUTHORIZED_SESSION_EXPIRED",
    );
  }
}

export async function assertAuthorizedSocketState(
  registry: DeviceSessionRegistry,
  operationalLogsService: OperationalLogsService,
  moduloId: string,
  socket: Socket,
  approvedFingerprint: string,
  payload?: OpenBarrierCommandPayload,
): Promise<void> {
  const socketModuleId =
    typeof socket.data.moduloId === "string" ? socket.data.moduloId : "";
  const socketFingerprint =
    typeof socket.data.deviceFingerprint === "string"
      ? socket.data.deviceFingerprint
      : "";
  const socketApproved = Boolean(socket.data.deviceApproved);

  if (
    !socketApproved ||
    socketModuleId !== moduloId ||
    socketFingerprint !== approvedFingerprint
  ) {
    registry.deleteAuthorizedConnection(moduloId);
    registry.deleteSession(socket.id);
    await operationalLogsService.logIncident({
      scope: "access_flow",
      type: "barrier_command_socket_mismatch",
      severity: "critical",
      moduloId,
      ticketId: payload?.accessTracking?.ticketId,
      flowId: payload?.accessTracking?.ticketId,
      source: "backend",
      message: "Se rechazo apertura de barrera porque el socket no coincide con la sesion autorizada.",
      metadata: {
        socketId: socket.id,
        socketModuloId: socketModuleId,
        expectedModuloId: moduloId,
        socketFingerprint,
        expectedFingerprint: approvedFingerprint,
        socketApproved,
        accessTracking: payload?.accessTracking,
      },
    });
    throw CustomError.forbidden(
      "El socket del dispositivo no coincide con la sesion autorizada",
      {
        moduloId,
        socketId: socket.id,
        socketModuloId: socketModuleId,
        socketFingerprint,
        approvedFingerprint,
        socketApproved,
      },
      "AUTHORIZED_SOCKET_MISMATCH",
    );
  }
}
