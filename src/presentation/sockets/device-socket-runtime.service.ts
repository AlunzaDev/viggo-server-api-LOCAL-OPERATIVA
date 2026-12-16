import { Server as SocketServer, Socket } from "socket.io";
import { envs } from "../../config";
import { CustomError } from "../../domain/errors/custom.error";
import { buildOperationalLogsService } from "../dependencies/operational-logs.dependencies";
import { ModuleService } from "../../application/services/parking/module.service";
import { DeviceSessionRegistry } from "./device-session-registry";
import {
  DEVICE_HEARTBEAT_TIMEOUT_MS,
  DeviceBindingUpdatedPayload,
  OpenBarrierCommandPayload,
  OpenBarrierResponse,
} from "./device-socket.types";
import { normalizeOpenBarrierResponse } from "./device-socket-runtime.helpers";
import { assertAuthorizedConnection, assertAuthorizedSocketState } from "./device-socket-authorization";
import { logger } from "../../config/plugins/logger.plugin";

const operationalLogsService = buildOperationalLogsService();

export class DeviceSocketRuntimeService {
  constructor(
    private readonly moduleService: ModuleService,
    private readonly registry: DeviceSessionRegistry,
  ) {}

  emitDeviceBindingUpdated(
    io: SocketServer | undefined,
    payload: DeviceBindingUpdatedPayload,
  ): void {
    if (!io) {
      return;
    }

    io.to("Modulos").emit("deviceBindingUpdated", payload);
    logger.info("deviceBindingUpdated emitted:", payload);
  }

  async handleDisconnect(socket: Socket): Promise<void> {
    const moduloId = socket.data.moduloId as string | undefined;
    const runtimeStatus = this.registry.resolveDisconnectRuntimeStatus(socket.id);
    const disconnectFingerprint =
      typeof socket.data.deviceFingerprint === "string"
        ? socket.data.deviceFingerprint
        : "";
    const approvedFlag = Boolean(socket.data.deviceApproved);

    if (moduloId) {
      this.registry.deleteAuthorizedConnectionIfMatches(moduloId, socket.id);
      this.registry.deleteSession(socket.id);
      await this.moduleService.updateDeviceRuntime(moduloId, {
        fingerprint: disconnectFingerprint || undefined,
        socketId: socket.id,
        connectionStatus: runtimeStatus,
        isConnected: false,
        isAuthorized: approvedFlag,
        lastDisconnectAt: new Date(),
        message: approvedFlag
          ? "Dispositivo autorizado desconectado"
          : "Socket del dispositivo desconectado",
      });
      await operationalLogsService.logEvent({
        scope: "device",
        type: "device_disconnected",
        severity: approvedFlag ? "warning" : "info",
        moduloId,
        source: "device",
        message: approvedFlag
          ? "El dispositivo autorizado se desconecto del modulo."
          : "El socket del dispositivo se desconecto.",
        statusBefore: "CONNECTED",
        statusAfter: runtimeStatus,
        metadata: {
          socketId: socket.id,
          fingerprint: disconnectFingerprint || undefined,
          authorized: approvedFlag,
        },
      });
      logger.info(`Modulo ${moduloId} disconnected`);
    } else {
      this.registry.deleteSession(socket.id);
    }

    logger.info(`Socket disconnected: ${socket.id}`);
  }

  async openBarrier(
    io: SocketServer | undefined,
    moduloId: string,
    payload?: OpenBarrierCommandPayload,
  ): Promise<void> {
    if (!io) {
      throw CustomError.internalServer("Socket server no inicializado");
    }

    const authorizedConnection = this.registry.getAuthorizedConnection(moduloId);

    if (!authorizedConnection) {
      if (envs.BARRIER_SOCKET_REQUIRED) {
        logger.warn("Open barrier rejected: no authorized device connected", {
          moduloId,
        });
        await operationalLogsService.logIncident({
          scope: "access_flow",
          type: "socket_not_connected",
          severity: "critical",
          moduloId,
          ticketId: payload?.accessTracking?.ticketId,
          flowId: payload?.accessTracking?.ticketId,
          source: "backend",
          message: "No hay un dispositivo autorizado conectado para abrir la barrera.",
          metadata: {
            barrierSocketRequired: true,
            accessTracking: payload?.accessTracking,
          },
        });
        throw CustomError.badRequest(
          "El modulo no tiene un dispositivo autorizado conectado",
        );
      }

      logger.warn(
        `Modulo ${moduloId} sin dispositivo autorizado conectado. BARRIER_SOCKET_REQUIRED=false`,
      );
      return;
    }

    await assertAuthorizedConnection(
      this.moduleService,
      this.registry,
      operationalLogsService,
      moduloId,
      authorizedConnection.socketId,
      authorizedConnection.fingerprint,
    );

    const approvedSession = this.registry.getSession(
      authorizedConnection.socketId,
    );
    if (!approvedSession || approvedSession.status !== "APPROVED") {
      this.registry.deleteAuthorizedConnection(moduloId);
      logger.warn(
        "Open barrier rejected: authorized session missing or not approved",
        {
          moduloId,
          socketId: authorizedConnection.socketId,
          sessionStatus: approvedSession?.status ?? null,
        },
      );
      throw CustomError.forbidden(
        "La sesion del dispositivo no esta aprobada",
        { moduloId, socketId: authorizedConnection.socketId },
        "AUTHORIZED_SESSION_NOT_APPROVED",
      );
    }

    const socket = io.sockets.sockets.get(authorizedConnection.socketId);

    if (!socket) {
      this.registry.deleteAuthorizedConnection(moduloId);

      if (envs.BARRIER_SOCKET_REQUIRED) {
        logger.warn("Open barrier rejected: authorized socket not available", {
          moduloId,
          socketId: authorizedConnection.socketId,
        });
        await operationalLogsService.logIncident({
          scope: "access_flow",
          type: "device_socket_missing",
          severity: "critical",
          moduloId,
          ticketId: payload?.accessTracking?.ticketId,
          flowId: payload?.accessTracking?.ticketId,
          source: "backend",
          message: "El socket del dispositivo autorizado ya no estaba disponible para abrir la barrera.",
          metadata: {
            socketId: authorizedConnection.socketId,
            accessTracking: payload?.accessTracking,
          },
        });
        throw CustomError.badRequest(
          "El dispositivo autorizado ya no esta conectado",
        );
      }

      logger.warn(
        `Socket autorizado ${authorizedConnection.socketId} no disponible para modulo ${moduloId}`,
      );
      return;
    }

    await assertAuthorizedSocketState(
      this.registry,
      operationalLogsService,
      moduloId,
      socket,
      authorizedConnection.fingerprint,
      payload,
    );

    this.registry.touchSession(authorizedConnection.socketId);
    await operationalLogsService.logEvent({
      scope: "access_flow",
      type: "barrier_open_requested",
      moduloId,
      ticketId: payload?.accessTracking?.ticketId,
      flowId: payload?.accessTracking?.ticketId,
      source: "backend",
      message: "Se solicito la apertura de barrera al dispositivo autorizado.",
      metadata: {
        accessTracking: payload?.accessTracking,
        socketId: authorizedConnection.socketId,
        fingerprint: authorizedConnection.fingerprint,
      },
    });

    logger.info("Open barrier authorized connection validated:", {
      moduloId,
      socketId: authorizedConnection.socketId,
      fingerprint: authorizedConnection.fingerprint,
    });

    const response = await this.emitOpenBarrier(socket, payload);

    if (!response.ok) {
      logger.warn("Open barrier rejected by device response:", {
        moduloId,
        socketId: authorizedConnection.socketId,
        response,
      });
      await operationalLogsService.logIncident({
        scope: "access_flow",
        type:
          response.error === "Timeout al abrir barrera"
            ? "barrier_open_timeout"
            : "barrier_not_opened",
        severity: "critical",
        moduloId,
        ticketId: payload?.accessTracking?.ticketId,
        flowId: payload?.accessTracking?.ticketId,
        source: "device",
        message: response.error ?? "El dispositivo no confirmo la apertura de barrera.",
        metadata: {
          socketId: authorizedConnection.socketId,
          response,
          accessTracking: payload?.accessTracking,
        },
      });
      throw CustomError.badRequest(
        response.error ?? "No se pudo abrir la barrera",
      );
    }

    await operationalLogsService.logEvent({
      scope: "access_flow",
      type: "barrier_open_confirmed",
      moduloId,
      ticketId: payload?.accessTracking?.ticketId,
      flowId: payload?.accessTracking?.ticketId,
      source: "device",
      message: "El dispositivo confirmo la apertura de barrera.",
      metadata: {
        socketId: authorizedConnection.socketId,
        accessTracking: payload?.accessTracking,
      },
    });
    logger.info("Open barrier succeeded:", {
      moduloId,
      socketId: authorizedConnection.socketId,
    });
  }

  async expireStaleSessions(io: SocketServer | undefined): Promise<void> {
    const now = Date.now();

    for (const session of this.registry.getSessions()) {
      if (session.status !== "APPROVED") {
        continue;
      }

      if (now - session.lastSeenAt.getTime() <= DEVICE_HEARTBEAT_TIMEOUT_MS) {
        continue;
      }

      this.registry.deleteSession(session.socketId);
      this.registry.deleteAuthorizedConnectionIfMatches(
        session.moduloId,
        session.socketId,
      );

      await this.moduleService.updateDeviceRuntime(session.moduloId, {
        fingerprint: session.fingerprint,
        socketId: session.socketId,
        connectionStatus: "DISCONNECTED",
        isConnected: false,
        isAuthorized: true,
        lastDisconnectAt: new Date(),
        message: "La sesion expiro por falta de heartbeat",
      });
      await operationalLogsService.logIncident({
        scope: "device",
        type: "heartbeat_lost",
        severity: "critical",
        moduloId: session.moduloId,
        flowId: session.fingerprint,
        source: "system",
        message: "La sesion del dispositivo expiro por falta de heartbeat.",
        statusBefore: "CONNECTED",
        statusAfter: "DISCONNECTED",
        metadata: {
          socketId: session.socketId,
          fingerprint: session.fingerprint,
          timeoutMs: DEVICE_HEARTBEAT_TIMEOUT_MS,
        },
      });

      const socket = io?.sockets.sockets.get(session.socketId);
      if (socket) {
        socket.disconnect(true);
      }

      logger.warn("Authorized device session expired by heartbeat timeout", {
        moduloId: session.moduloId,
        socketId: session.socketId,
        fingerprint: session.fingerprint,
      });
    }
  }

  private emitOpenBarrier(
    socket: Socket,
    payload?: OpenBarrierCommandPayload,
  ): Promise<OpenBarrierResponse> {
    return new Promise((resolve) => {
      socket
        .timeout(envs.BARRIER_SOCKET_TIMEOUT_MS)
        .emit(
          "openBarrier",
          payload ?? { msg: "open" },
          (error: Error | null, response: unknown) => {
            if (error) {
              resolve({ ok: false, error: "Timeout al abrir barrera" });
              return;
            }

            resolve(normalizeOpenBarrierResponse(response));
          },
        );
    });
  }
}
