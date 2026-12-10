import { buildDeviceSocketService } from "../dependencies/socket.dependencies";
import { Server as HttpServer } from "http";
import { Server as SocketServer, Socket } from "socket.io";
import { JwtPlugin } from "../../config/plugins/jwt.plugin";
import { envs } from "../../config/plugins/envs.plugin";
import { DeviceSocketService } from "./device-socket.service";
import {
  DEVICE_HEARTBEAT_INTERVAL_MS,
  DeviceRuntimeAccessEventPayload,
  DeviceBindingUpdatedPayload,
  OpenBarrierCommandPayload,
  OpenBarrierResponse,
  STALE_SESSION_SCAN_INTERVAL_MS,
} from "./device-socket.types";
import { logger } from "../../config/plugins/logger.plugin";

export class SocketServerPlugin {
  private static readonly allowedRooms = new Set(["Modulos"]);
  private static io?: SocketServer;
  private static deviceService?: DeviceSocketService;
  private static get deviceSocketService(): DeviceSocketService {
    return this.deviceService ??= buildDeviceSocketService();
  }
  private static staleSessionMonitorStarted = false;

  static init(httpServer: HttpServer) {
    const io = new SocketServer(httpServer, {
      cors: {
        origin:
          envs.CORS_ALLOWED_ORIGINS.length > 0
            ? envs.CORS_ALLOWED_ORIGINS
            : "*",
        methods: ["GET", "POST"],
      },
      transports: ["polling", "websocket"],
    });

    this.io = io;
    void this.deviceSocketService;
    this.startStaleSessionMonitor();

    io.use(async (socket, next) => {
      try {
        const token = this.getHandshakeToken(socket);

        if (!token) {
          return next(new Error("No token provided"));
        }

        const payload = await JwtPlugin.validateToken(token);

        if (!payload || typeof payload !== "object") {
          return next(new Error("Invalid token"));
        }

        const uid =
          "id" in payload
            ? String(payload.id)
            : "uid" in payload
              ? String(payload.uid)
              : "";

        if (!uid) {
          return next(new Error("Invalid token"));
        }

        socket.data.uid = uid;
        next();
      } catch (_error) {
        next(new Error("Unauthorized"));
      }
    });

    io.on("connection", (socket) => {
      logger.info(`Socket connected: ${socket.id}`);

      socket.on("entrarSala", ({ sala }: { sala?: string }) => {
        const requestedRoom = String(sala ?? "").trim();
        if (!requestedRoom) return;
        if (!this.allowedRooms.has(requestedRoom)) {
          logger.warn("Socket room join rejected:", {
            socketId: socket.id,
            requestedRoom,
          });
          return;
        }
        socket.join(requestedRoom);
        logger.info(`Socket ${socket.id} joined room ${requestedRoom}`);
      });

      socket.on("registrarDispositivo", async (payload, callback) => {
        await this.deviceSocketService.handleDeviceRegistration(
          socket,
          payload,
          callback as ((response: OpenBarrierResponse) => void) | undefined,
        );
      });

      socket.on("deviceHeartbeat", async (payload, callback) => {
        await this.deviceSocketService.handleDeviceHeartbeat(
          socket,
          payload,
          callback as ((response: OpenBarrierResponse) => void) | undefined,
        );
      });

      socket.on("runtimeAccessEvent", async (payload, callback) => {
        await this.deviceSocketService.handleRuntimeAccessEvent(
          socket,
          payload as DeviceRuntimeAccessEventPayload,
          callback as ((response: OpenBarrierResponse) => void) | undefined,
        );
      });

      socket.on("disconnect", () => {
        void this.deviceSocketService.handleDisconnect(socket);
      });
    });

    return io;
  }

  static async openBarrier(
    moduloId: string,
    payload?: OpenBarrierCommandPayload,
  ): Promise<void> {
    await this.deviceSocketService.openBarrier(this.io, moduloId, payload);
  }

  static emitDeviceBindingUpdated(payload: DeviceBindingUpdatedPayload): void {
    this.deviceSocketService.emitDeviceBindingUpdated(this.io, payload);
  }

  private static getHandshakeToken(socket: Socket): string {
    const headerToken = socket.handshake.headers["x-token"];
    const authToken = socket.handshake.auth?.token;

    if (typeof headerToken === "string") return headerToken.trim();
    if (typeof authToken === "string") return authToken.trim();

    return "";
  }

  private static startStaleSessionMonitor() {
    if (this.staleSessionMonitorStarted) {
      return;
    }

    this.staleSessionMonitorStarted = true;

    setInterval(() => {
      void this.deviceSocketService.expireStaleSessions(this.io);
    }, STALE_SESSION_SCAN_INTERVAL_MS);
    logger.info(
      `Device heartbeat monitor started. Interval=${DEVICE_HEARTBEAT_INTERVAL_MS}ms timeout monitor active`,
    );
  }
}
