import { Socket } from "socket.io";
import { CustomError } from "../../domain/errors/custom.error";
import { buildOperationalLogsService } from "../dependencies/operational-logs.dependencies";
import { ModuleService } from "../../application/services/parking/module.service";
import { reportedRelease } from "../../application/services/release/reported-release";
import type { DesiredReleaseService } from "../../application/services/release/desired-release.service";
import { describeUpdateResult, parseUpdateResult } from "../../application/services/release/update-result";
import { DeviceSessionRegistry } from "./device-session-registry";
import {
  DeviceRegistrationEventPayload,
  OpenBarrierResponse,
} from "./device-socket.types";
import { logger } from "../../config/plugins/logger.plugin";

const operationalLogsService = buildOperationalLogsService();

type SocketResponseCallback = (response: OpenBarrierResponse) => void;

export class DeviceSocketRegistrationService {
  private readonly recordedUpdateResults = new Map<string, string>();

  constructor(
    private readonly moduleService: ModuleService,
    private readonly registry: DeviceSessionRegistry,
    private readonly getModuleIdFromToken: (moduleToken: string) => Promise<string>,
    private readonly getRemoteAddress: (socket: Socket) => string,
    private readonly normalizeFingerprint: (fingerprint?: string) => string,
    private readonly desiredReleases?: Pick<DesiredReleaseService, "forExpendedora">,
  ) {}

  async handleDeviceRegistration(
    socket: Socket,
    payload: DeviceRegistrationEventPayload,
    callback?: SocketResponseCallback,
  ): Promise<void> {
    try {
      if (!payload.moduleToken) {
        callback?.({ ok: false, error: "moduleToken is required" });
        return;
      }

      const moduloId = await this.getModuleIdFromToken(payload.moduleToken);
      const normalizedModuleId = String(payload.moduleId ?? "").trim();

      if (normalizedModuleId && normalizedModuleId !== moduloId) {
        callback?.({ ok: false, error: "moduleId does not match token" });
        return;
      }

      this.logRegistrationPayload(socket, payload, moduloId, normalizedModuleId);

      const registrationResult =
        await this.moduleService.validateDeviceRegistration(moduloId, {
          fingerprint: String(payload.deviceFingerprint ?? "").trim(),
          cpuSerial: String(payload.deviceIdentity?.cpu_serial ?? "").trim(),
          machineId: String(payload.deviceIdentity?.machine_id ?? "").trim(),
          primaryMac: String(payload.deviceIdentity?.primary_mac ?? "").trim(),
          ipAddress: this.getRemoteAddress(socket),
          locationLabel: String(
            payload.deviceIdentity?.location_label ?? "",
          ).trim(),
          hasActiveConnection: this.registry.isAnotherActiveAuthorizedSocket(
            moduloId,
            socket.id,
          ),
          deviceSecret: String(payload.deviceSecret ?? "").trim(),
        });

      const normalizedFingerprint = this.normalizeFingerprint(
        payload.deviceFingerprint,
      );
      const now = new Date();

      this.registry.setAuthorizedConnection(moduloId, {
        socketId: socket.id,
        fingerprint: normalizedFingerprint,
      });

      await this.moduleService.updateDeviceRuntime(moduloId, {
        fingerprint: normalizedFingerprint,
        socketId: socket.id,
        ipAddress: this.getRemoteAddress(socket),
        locationLabel: String(
          payload.deviceIdentity?.location_label ?? "",
        ).trim(),
        connectionStatus: "CONNECTED",
        isConnected: true,
        isAuthorized: true,
        connectedAt: now,
        lastHeartbeatAt: now,
        message: "Dispositivo autorizado conectado",
        release: reportedRelease(payload.release),
      });

      await this.moduleService.recordDeviceConnectionAudit(moduloId, {
        fingerprint: normalizedFingerprint,
        cpuSerial: String(payload.deviceIdentity?.cpu_serial ?? "").trim(),
        machineId: String(payload.deviceIdentity?.machine_id ?? "").trim(),
        primaryMac: String(payload.deviceIdentity?.primary_mac ?? "").trim(),
        ipAddress: this.getRemoteAddress(socket),
        locationLabel: String(
          payload.deviceIdentity?.location_label ?? "",
        ).trim(),
        socketId: socket.id,
        status: "APPROVED",
        reason: "Dispositivo autorizado y conexion registrada",
      });

      this.registry.setSession({
        socketId: socket.id,
        moduloId,
        fingerprint: normalizedFingerprint,
        status: "APPROVED",
        connectedAt: now,
        lastSeenAt: now,
      });

      socket.data.moduloId = moduloId;
      socket.data.deviceFingerprint = normalizedFingerprint;
      socket.data.deviceApproved = true;
      await operationalLogsService.logEvent({
        scope: "device",
        type: "device_registration_approved",
        severity: "info",
        moduloId,
        source: "device",
        message: "Un dispositivo autorizado se conecto correctamente al modulo.",
        metadata: {
          socketId: socket.id,
          fingerprint: normalizedFingerprint,
          locationLabel: String(payload.deviceIdentity?.location_label ?? "").trim() || undefined,
          issuedDeviceSecret: Boolean(registrationResult.issuedDeviceSecret),
        },
      });

      logger.info("Device registration approved:", {
        moduloId,
        socketId: socket.id,
        fingerprint: normalizedFingerprint,
        issuedDeviceSecret: Boolean(registrationResult.issuedDeviceSecret),
      });

      callback?.({
        ok: true,
        deviceSecret: registrationResult.issuedDeviceSecret,
      });
    } catch (error) {
      await this.handleRegistrationError(socket, payload, error, callback);
    }
  }

  async handleDeviceHeartbeat(
    socket: Socket,
    payload: DeviceRegistrationEventPayload,
    callback?: SocketResponseCallback,
  ): Promise<void> {
    try {
      if (!payload.moduleToken) {
        callback?.({ ok: false, error: "moduleToken is required" });
        return;
      }

      const moduloId = await this.getModuleIdFromToken(payload.moduleToken);
      const normalizedModuleId = String(payload.moduleId ?? "").trim();
      const normalizedFingerprint = this.normalizeFingerprint(
        payload.deviceFingerprint,
      );

      if (normalizedModuleId && normalizedModuleId !== moduloId) {
        callback?.({ ok: false, error: "moduleId does not match token" });
        return;
      }

      if (socket.data.moduloId !== moduloId) {
        callback?.({
          ok: false,
          error: "El socket no coincide con el modulo registrado",
          code: "SOCKET_MODULE_MISMATCH",
        });
        return;
      }

      if (socket.data.deviceFingerprint !== normalizedFingerprint) {
        callback?.({
          ok: false,
          error: "El heartbeat no coincide con el fingerprint registrado",
          code: "SOCKET_FINGERPRINT_MISMATCH",
        });
        return;
      }

      await this.moduleService.recordAuthorizedHeartbeat(moduloId, {
        fingerprint: normalizedFingerprint,
        cpuSerial: String(payload.deviceIdentity?.cpu_serial ?? "").trim(),
        machineId: String(payload.deviceIdentity?.machine_id ?? "").trim(),
        primaryMac: String(payload.deviceIdentity?.primary_mac ?? "").trim(),
        ipAddress: this.getRemoteAddress(socket),
        locationLabel: String(
          payload.deviceIdentity?.location_label ?? "",
        ).trim(),
        deviceSecret: String(payload.deviceSecret ?? "").trim(),
        socketId: socket.id,
        message: "Heartbeat autorizado recibido",
        release: reportedRelease(payload.release),
      });

      this.registry.touchSession(socket.id);
      const updateResultAck = await this.recordUpdateResult(moduloId, payload.updateResult);
      const release = reportedRelease(payload.release);
      callback?.({
        ok: true,
        desiredRelease: release ? this.desiredReleases?.forExpendedora(release.platform) ?? null : null,
        ...(updateResultAck ? { updateResultAck } : {}),
      });
    } catch (error) {
      await this.handleHeartbeatError(socket, payload, error, callback);
    }
  }

  private async handleRegistrationError(
    socket: Socket,
    payload: DeviceRegistrationEventPayload,
    error: unknown,
    callback?: SocketResponseCallback,
  ): Promise<void> {
    const normalizedFingerprint = this.normalizeFingerprint(
      payload.deviceFingerprint,
    );
    const moduleIdFromClient = String(payload.moduleId ?? "").trim();
    const moduleIdFromSession =
      typeof socket.data.moduloId === "string" ? socket.data.moduloId : "";
    const fallbackModuleId = moduleIdFromSession || moduleIdFromClient;

    if (error instanceof CustomError) {
      const sessionStatus = this.registry.resolveSessionStatusFromErrorCode(
        error.code,
      );

      if (fallbackModuleId && normalizedFingerprint) {
        await this.moduleService.updateDeviceRuntime(fallbackModuleId, {
          fingerprint: normalizedFingerprint,
          socketId: socket.id,
          ipAddress: this.getRemoteAddress(socket),
          locationLabel: String(
            payload.deviceIdentity?.location_label ?? "",
          ).trim(),
          connectionStatus: this.registry.resolveRuntimeStatusFromErrorCode(
            error.code,
          ),
          isConnected: false,
          isAuthorized: false,
          lastDisconnectAt: new Date(),
          message: error.message,
        });

        await this.moduleService.recordDeviceConnectionAudit(fallbackModuleId, {
          fingerprint: normalizedFingerprint,
          cpuSerial: String(payload.deviceIdentity?.cpu_serial ?? "").trim(),
          machineId: String(payload.deviceIdentity?.machine_id ?? "").trim(),
          primaryMac: String(payload.deviceIdentity?.primary_mac ?? "").trim(),
          ipAddress: this.getRemoteAddress(socket),
          locationLabel: String(
            payload.deviceIdentity?.location_label ?? "",
          ).trim(),
          socketId: socket.id,
          status: sessionStatus,
          reason: error.message,
        });

        this.registry.setSession({
          socketId: socket.id,
          moduloId: fallbackModuleId,
          fingerprint: normalizedFingerprint,
          status: sessionStatus,
          connectedAt: new Date(),
          lastSeenAt: new Date(),
        });
      }

      socket.data.moduloId = fallbackModuleId || undefined;
      socket.data.deviceFingerprint = normalizedFingerprint || undefined;
      socket.data.deviceApproved = false;

      logger.warn("Device registration rejected:", {
        socketId: socket.id,
        moduloId: fallbackModuleId || null,
        code: error.code,
        message: error.message,
        details: error.details ?? null,
        sessionStatus,
      });
      await operationalLogsService.logIncident({
        scope: "device",
        type: "device_registration_rejected",
        severity: "warning",
        moduloId: fallbackModuleId || undefined,
        source: "device",
        message: error.message,
        statusAfter: sessionStatus,
        metadata: {
          socketId: socket.id,
          code: error.code,
          details: error.details ?? null,
          fingerprint: normalizedFingerprint || undefined,
        },
      });

      callback?.({
        ok: false,
        error: error.message,
        code: error.code,
      });
      return;
    }

    const message =
      error instanceof Error ? error.message : "Invalid moduleToken";
    callback?.({ ok: false, error: message });
  }

  private async handleHeartbeatError(
    socket: Socket,
    payload: DeviceRegistrationEventPayload,
    error: unknown,
    callback?: SocketResponseCallback,
  ): Promise<void> {
    const message = error instanceof Error ? error.message : "Heartbeat invalido";
    const errorCode = error instanceof CustomError ? error.code : undefined;

    if (error instanceof CustomError) {
      const moduloId =
        typeof socket.data.moduloId === "string"
          ? socket.data.moduloId
          : String(payload.moduleId ?? "").trim();
      const fingerprint = this.normalizeFingerprint(payload.deviceFingerprint);

      if (moduloId && fingerprint) {
        await this.moduleService.updateDeviceRuntime(moduloId, {
          fingerprint,
          socketId: socket.id,
          ipAddress: this.getRemoteAddress(socket),
          locationLabel: String(
            payload.deviceIdentity?.location_label ?? "",
          ).trim(),
          connectionStatus: "MISMATCH",
          isConnected: false,
          isAuthorized: false,
          lastDisconnectAt: new Date(),
          message,
        });
        await operationalLogsService.logIncident({
          scope: "device",
          type: "device_heartbeat_rejected",
          severity: "warning",
          moduloId,
          source: "device",
          message,
          statusAfter: "MISMATCH",
          metadata: {
            socketId: socket.id,
            code: error.code,
            fingerprint,
          },
        });
      }
    }

    this.registry.deleteSession(socket.id);
    const currentModuleId =
      typeof socket.data.moduloId === "string" ? socket.data.moduloId : "";
    if (currentModuleId) {
      this.registry.deleteAuthorizedConnectionIfMatches(currentModuleId, socket.id);
    }
    socket.data.deviceApproved = false;
    callback?.({ ok: false, error: message, code: errorCode });
    socket.disconnect(true);
  }

  private logRegistrationPayload(
    socket: Socket,
    payload: DeviceRegistrationEventPayload,
    moduloId: string,
    normalizedModuleId: string,
  ): void {
    logger.info("Device registration payload received:", {
      socketId: socket.id,
      moduloIdFromToken: moduloId,
      moduleIdFromClient: normalizedModuleId || null,
      deviceFingerprint: String(payload.deviceFingerprint ?? "").trim() || null,
      cpuSerial: String(payload.deviceIdentity?.cpu_serial ?? "").trim() || null,
      machineId: String(payload.deviceIdentity?.machine_id ?? "").trim() || null,
      primaryMac: String(payload.deviceIdentity?.primary_mac ?? "").trim() || null,
      ipAddress: this.getRemoteAddress(socket),
      locationLabel:
        String(payload.deviceIdentity?.location_label ?? "").trim() || null,
      hasDeviceSecret: Boolean(String(payload.deviceSecret ?? "").trim()),
    });
  }

  /**
   * Puts a device's update result in the operational log once and returns its id, so the
   * device stops sending it. A result already on record is acknowledged again without a new entry.
   */
  private async recordUpdateResult(moduloId: string, value: unknown): Promise<string | undefined> {
    const result = parseUpdateResult(value);
    if (!result) return undefined;
    if (this.recordedUpdateResults.get(moduloId) === result.id) return result.id;

    await operationalLogsService.logEvent({
      scope: "device",
      type: `device_update_${result.status}`,
      severity: result.status === "updated" ? "info" : "warning",
      moduloId,
      source: "device",
      message: describeUpdateResult(result),
      metadata: { updateId: result.id, from: result.from, to: result.to, reason: result.reason },
    });
    this.recordedUpdateResults.set(moduloId, result.id);
    return result.id;
  }
}
