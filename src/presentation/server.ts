import cors, { CorsOptions } from "cors";
import express, { Router } from "express";
import { createServer, Server as HttpServer } from "http";
import { envs } from "../config/plugins/envs.plugin";
import { PostgresDatabase } from "../data/postgres";
import { registerErrorMiddlewares } from "./middlewares/error-handler.middleware";
import { requestLoggingMiddleware } from "./middlewares/request-logging.middleware";
import { apiRateLimit, securityHeaders } from "./middlewares/security.middleware";
import { SocketServerPlugin } from "./sockets/socket-server";
import { logger } from "../config/plugins/logger.plugin";
import { registerWebApp } from "./middlewares/web-app.middleware";

interface ServerOptions {
  host?: string;
  port: number;
  publicPath?: string;
  webDistPath?: string;
  routes: Router;
}

export class Server {
  private static readonly fallbackPort = 3002;
  private readonly app = express();
  private readonly httpServer: HttpServer;
  private readonly host: string;
  private readonly port: number;
  private readonly publicPath: string;
  private readonly routes: Router;
  private readonly webDistPath: string;
  private shuttingDown = false;

  constructor({
    host = "0.0.0.0",
    port,
    publicPath = "public",
    webDistPath = "",
    routes,
  }: ServerOptions) {
    this.host = host;
    this.port = port;
    this.publicPath = publicPath;
    this.routes = routes;
    this.webDistPath = webDistPath;
    this.httpServer = createServer(this.app);
  }

  async start(): Promise<void> {
    await PostgresDatabase.connect({
      databaseUrl: envs.DATABASE_URL,
      poolMax: envs.DATABASE_POOL_MAX,
    });

    const corsOptions: CorsOptions = {
      origin: (origin, callback) => {
        if (!origin) {
          return callback(null, true);
        }
        if (envs.CORS_ALLOWED_ORIGINS.length === 0) {
          return callback(null, !envs.PROD);
        }
        return callback(null, envs.CORS_ALLOWED_ORIGINS.includes(origin));
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Authorization",
        "Content-Type",
        "X-Requested-With",
        "X-Token",
        "X-API-KEY",
        "Idempotency-Key",
      ],
    };

    this.app.disable("x-powered-by");
    this.app.use(securityHeaders);
    this.app.use(cors(corsOptions));
    this.app.use(apiRateLimit({
      windowMs: 60_000,
      maxRequests: envs.RATE_LIMIT_PER_MINUTE,
      exempt: ["/api/health"],
    }));
    this.app.use(express.json({ limit: "2mb" }));
    this.app.use(express.urlencoded({ extended: true }));
    const registerSpaFallback = registerWebApp(this.app, this.webDistPath);
    this.app.use(express.static(this.publicPath));
    this.app.use(requestLoggingMiddleware);
    this.app.use(this.routes);
    registerSpaFallback();

    registerErrorMiddlewares(this.app);

    SocketServerPlugin.init(this.httpServer);
    await this.listenWithFallback(this.port);

    process.once("SIGTERM", () => void this.shutdown("SIGTERM"));
    process.once("SIGINT", () => void this.shutdown("SIGINT"));
  }

  /** Stops accepting requests, lets in-flight ones finish, then closes the database pools. */
  private async shutdown(signal: string): Promise<void> {
    if (this.shuttingDown) return;
    this.shuttingDown = true;
    logger.info(`[OPERATIVO] ${signal} received, shutting down`);

    const forceExit = setTimeout(() => {
      logger.error("[OPERATIVO] Shutdown timed out, forcing exit");
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    try {
      await new Promise<void>((resolve) => {
        this.httpServer.close(() => resolve());
        this.httpServer.closeIdleConnections();
      });
      await PostgresDatabase.disconnect();
      process.exit(0);
    } catch (error) {
      logger.error("[OPERATIVO] Error during shutdown", error);
      process.exit(1);
    }
  }

  private listenWithFallback(port: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const onError = (error: NodeJS.ErrnoException) => {
        this.httpServer.off("listening", onListening);

        if (error.code === "EADDRINUSE" && port === this.port) {
          logger.warn(
            `[OPERATIVO] Port ${port} is busy. Trying ${Server.fallbackPort}.`,
          );
          this.listenWithFallback(Server.fallbackPort).then(resolve).catch(reject);
          return;
        }

        reject(error);
      };

      const onListening = () => {
        this.httpServer.off("error", onError);
        logger.info(`[OPERATIVO] Server running on ${this.host}:${port}`);
        resolve();
      };

      this.httpServer.once("error", onError);
      this.httpServer.once("listening", onListening);
      this.httpServer.listen(port, this.host);
    });
  }
}
