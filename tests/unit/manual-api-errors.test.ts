import type { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InstallationIdentityService } from "../../src/application/services/installation/installation-identity.service";
import type { InstallationLinkService } from "../../src/application/services/installation/installation-link.service";
import type { ModuleService } from "../../src/application/services/parking/module.service";
import type { LocalInstallationService } from "../../src/application/services/installation/local-installation.service";
import type { HealthRepository } from "../../src/domain/repositories/system/health.repository";
import type { OutboxRepository } from "../../src/domain/repositories/system/outbox.repository";
import { CustomError } from "../../src/domain/errors/custom.error";
import { LoginCorreoSchema } from "../../src/domain/dtos";
import { AuthMiddleware } from "../../src/presentation/middlewares/auth.middleware";
import { validate } from "../../src/presentation/middlewares/validate.middleware";
import { rateLimitMiddleware } from "../../src/presentation/middlewares/rate-limit.middleware";
import { requireSyncAuth } from "../../src/presentation/middlewares/sync-auth.middleware";
import { InstallationController } from "../../src/presentation/routes/installation/installation.controller";
import { ModuleController } from "../../src/presentation/routes/parking/module.controller";
import { HealthController } from "../../src/presentation/routes/health/health.controller";
import { logger } from "../../src/config/plugins/logger.plugin";

vi.mock("../../src/presentation/dependencies/repositories.dependencies", () => ({
  buildAuthRepository: () => ({}),
  buildPermissionProfileRepository: () => ({}),
}));

const request = (fields: object = {}) => ({ header: vi.fn(), ...fields }) as unknown as Request;
const response = () => {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const setHeader = vi.fn();
  return { res: { status, setHeader } as unknown as Response, status, json, setHeader };
};
const expectError = (result: ReturnType<typeof response>, status: number, message: string, code: string, details: object | null = null) => {
  expect(result.status).toHaveBeenCalledWith(status);
  expect(result.json).toHaveBeenCalledWith({ ok: false, message, error: message, code, statusCode: status, details });
};

const emptyOutbox = () => ({
  stats: vi.fn().mockResolvedValue({ pending: 0, oldestPendingAt: null, lastSentAt: null }),
}) as unknown as OutboxRepository;

afterEach(() => { vi.restoreAllMocks(); });

describe("manual API error responses", () => {
  it("returns Spanish contractual 401 for missing authentication", async () => {
    const result = response();
    const next = vi.fn();
    await AuthMiddleware.requireAuth(request(), result.res, next);
    expectError(result, 401, "Token no proporcionado", "UNAUTHORIZED");
    expect(next).not.toHaveBeenCalled();
    AuthMiddleware.requireRoles("SUPER_ROLE")(request(), result.res, next);
    expectError(result, 401, "No autorizado", "UNAUTHORIZED");
  });

  it("returns Spanish contractual 403 for insufficient roles", () => {
    const result = response();
    const next = vi.fn();
    AuthMiddleware.requireRoles("SUPER_ROLE")(request({ usuario: { rol: "ADMIN_ROLE" } }), result.res, next);
    expectError(result, 403, "No tienes permisos para realizar esta acción", "FORBIDDEN");
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects invalid login data with contractual 400 before reaching the controller", () => {
    const next = vi.fn();
    const result = response();
    validate({ body: LoginCorreoSchema })(request({ body: {} }), result.res, next);
    expectError(result, 400, "'correo' es requerido", "VALIDATION_ERROR", {
      fields: [
        { field: "correo", message: "'correo' es requerido" },
        { field: "password", message: "'password' es requerido" },
        { field: "app", message: "'app' es requerida" },
      ],
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("returns contractual 429 and preserves Retry-After", () => {
    vi.spyOn(Date, "now").mockReturnValue(1000);
    const middleware = rateLimitMiddleware({ windowMs: 60000, maxRequests: 1 });
    const req = request({ method: "POST", originalUrl: `/api/test/${randomUUID()}`, headers: {}, ip: "127.0.0.1" });
    const result = response();
    const next = vi.fn();
    middleware(req, result.res, next);
    middleware(req, result.res, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(result.setHeader).toHaveBeenCalledWith("Retry-After", "60");
    expectError(result, 429, "Demasiados intentos. Intenta de nuevo más tarde.", "TOO_MANY_REQUESTS");
  });

  it("returns contractual 401 for invalid sync credentials", async () => {
    vi.spyOn(InstallationIdentityService, "getCloudCredentials").mockResolvedValue({ installationId: "local", proyectoId: "project", token: "secret" });
    const result = response();
    const next = vi.fn();
    await requireSyncAuth(request({ header: vi.fn().mockReturnValue("Bearer invalid") }), result.res, next);
    expectError(result, 401, "Token de servicio no válido", "UNAUTHORIZED");
    expect(next).not.toHaveBeenCalled();
  });

  it("returns contractual 503 for unlinked sync and logs the public error", async () => {
    vi.spyOn(InstallationIdentityService, "getCloudCredentials").mockResolvedValue(null);
    const log = vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const result = response();
    const next = vi.fn();
    await requireSyncAuth(request(), result.res, next);
    expectError(result, 503, "La instalacion no esta vinculada a la nube", "INSTALLATION_NOT_LINKED");
    expect(log).toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it("moves pending changes into details without duplicating them at the root", async () => {
    const message = "Hay cambios locales sin enviar";
    const reset = vi.fn().mockRejectedValue(CustomError.conflict(message, { pending: 3 }, "OUTBOX_PENDING"));
    const controller = new InstallationController({ reset } as unknown as InstallationLinkService);
    const result = response();
    await controller.resetInstallation(request({ body: { installationId: "local" } }), result.res);
    expectError(result, 409, message, "OUTBOX_PENDING", { pending: 3 });
  });

  it("returns contractual 404 for unresolved remote support without losing resolution details", async () => {
    const resolution = { resolved: false, reason: "DEVICE_NOT_FOUND", targetIp: "192.0.2.1", candidates: [] };
    const resolveRemoteSupportDevice = vi.fn().mockResolvedValue(resolution);
    const controller = new ModuleController({ resolveRemoteSupportDevice } as unknown as ModuleService);
    const result = response();
    await controller.resolveRemoteSupportDevice(request({ params: { id: "module" } }), result.res);
    expectError(result, 404, "Dispositivo de soporte remoto no encontrado", "NOT_FOUND", resolution);
  });

  it("returns contractual 503 for failed database health and preserves successful health bodies", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const failed = { status: "error", latencyMs: null };
    const healthy = { status: "ok", latencyMs: 1 };
    const getDatabaseHealth = vi.fn().mockResolvedValueOnce(failed).mockResolvedValueOnce(healthy);
    const controller = new HealthController({ getDatabaseHealth } as unknown as HealthRepository, {} as LocalInstallationService, emptyOutbox());
    const result = response();
    await controller.db(request(), result.res);
    expectError(result, 503, "Base de datos no disponible", "SERVICE_UNAVAILABLE", { service: "viggo-operativo", ...failed });
    const success = response();
    await controller.db(request(), success.res);
    expect(success.status).toHaveBeenCalledWith(200);
    expect(success.json).toHaveBeenCalledWith({ service: "viggo-operativo", ...healthy });
  });

  it("hides persisted sync exceptions in health error details without changing success bodies", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const secret = "SELECT secret FROM internal_table";
    const installation = { status: "pending", proyectoId: "project", lastSyncStatus: "failed", lastSyncError: secret };
    const findDefault = vi.fn().mockResolvedValue(installation);
    const health = {
      getDatabaseHealth: vi.fn().mockResolvedValue({ status: "ok", latencyMs: 1 }),
      countDevices: vi.fn().mockResolvedValue({ total: 1, connected: 1, stale: 0 }),
    };
    const controller = new HealthController(health as unknown as HealthRepository, { findDefault } as unknown as LocalInstallationService, emptyOutbox());
    const local = response();
    await controller.localProject(request(), local.res);
    expect(local.status).toHaveBeenCalledWith(503);
    expect(local.json).toHaveBeenCalledWith(expect.objectContaining({ details: expect.objectContaining({ lastSyncError: "No se pudo sincronizar la configuración" }) }));
    expect(JSON.stringify(local.json.mock.calls)).not.toContain(secret);

    const summary = response();
    await controller.summary(request(), summary.res);
    expect(summary.status).toHaveBeenCalledWith(503);
    expect(summary.json).toHaveBeenCalledWith(expect.objectContaining({
      details: expect.objectContaining({
        localProject: expect.objectContaining({ lastSyncError: "No se pudo sincronizar la configuración" }),
        outbox: { pending: 0, oldestPendingAt: null, lastSentAt: null },
      }),
    }));
    expect(JSON.stringify(summary.json.mock.calls)).not.toContain(secret);

    findDefault.mockResolvedValue({ ...installation, status: "linked" });
    const success = response();
    await controller.localProject(request(), success.res);
    expect(success.status).toHaveBeenCalledWith(200);
    expect(success.json).toHaveBeenCalledWith(expect.objectContaining({ lastSyncError: secret }));
  });

  it("reports pending outbox events without degrading health", async () => {
    const health = {
      getDatabaseHealth: vi.fn().mockResolvedValue({ status: "ok", latencyMs: 1 }),
      countDevices: vi.fn().mockResolvedValue({ total: 1, connected: 1, stale: 0 }),
    };
    const findDefault = vi.fn().mockResolvedValue({ status: "linked", proyectoId: "project" });
    const stats = vi.fn().mockResolvedValue({ pending: 3, oldestPendingAt: 1000, lastSentAt: 2000 });
    const controller = new HealthController(
      health as unknown as HealthRepository,
      { findDefault } as unknown as LocalInstallationService,
      { stats } as unknown as OutboxRepository,
    );

    const result = response();
    await controller.summary(request(), result.res);
    expect(result.status).toHaveBeenCalledWith(200);
    expect(result.json).toHaveBeenCalledWith(expect.objectContaining({
      status: "ok",
      outbox: { pending: 3, oldestPendingAt: 1000, lastSentAt: 2000 },
    }));
    expect(stats).toHaveBeenCalledTimes(1);
  });

  it("returns healthy summary with null outbox when stats fail", async () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    const health = {
      getDatabaseHealth: vi.fn().mockResolvedValue({ status: "ok", latencyMs: 1 }),
      countDevices: vi.fn().mockResolvedValue({ total: 1, connected: 1, stale: 0 }),
    };
    const findDefault = vi.fn().mockResolvedValue({ status: "linked", proyectoId: "project" });
    const stats = vi.fn().mockRejectedValue(new Error("Outbox unavailable"));
    const controller = new HealthController(
      health as unknown as HealthRepository,
      { findDefault } as unknown as LocalInstallationService,
      { stats } as unknown as OutboxRepository,
    );

    const result = response();
    await controller.summary(request(), result.res);
    expect(result.status).toHaveBeenCalledWith(200);
    expect(result.json).toHaveBeenCalledWith(expect.objectContaining({
      status: "ok",
      outbox: null,
    }));
    expect(stats).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalled();
  });
});
