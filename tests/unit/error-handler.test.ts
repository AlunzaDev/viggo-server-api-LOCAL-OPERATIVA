import express from "express";
import type { Response } from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Prisma } from "../../src/generated/prisma/client";
import { translatePrismaError } from "../../src/infrastructure/datasources/postgres/prisma-errors";
import { CustomError } from "../../src/domain/errors/custom.error";
import { UniqueConstraintError } from "../../src/domain/errors/unique-constraint.error";
import { ErrorService } from "../../src/presentation/helpers/error.service";
import { registerErrorMiddlewares } from "../../src/presentation/middlewares/error-handler.middleware";
import { logger } from "../../src/config/plugins/logger.plugin";

const unexpected = new Error("SELECT secret FROM internal_table");
const details = { fields: [{ field: "id", message: "Requerido" }] };
let server: Server;
let base: string;

const call = async (path: string, init?: RequestInit) => {
    const response = await fetch(`${base}${path}`, init);
    return { status: response.status, body: await response.json() };
};

const technicalSecret = "SELECT secret FROM internal_table";
const prismaError = (code: string, meta: Record<string, unknown> = {}) =>
    new Prisma.PrismaClientKnownRequestError(technicalSecret, {
        code, clientVersion: "7.10.0", meta: { ...meta, secret: technicalSecret },
    });

// Multer is not an OPERATIVO dependency; reproduce its public Error shape.
const multerError = (code: string) => Object.assign(new Error(technicalSecret), {
    name: "MulterError", code, field: "internal_field", path: "/internal/private",
});

const unknownPrisma = prismaError("P2010");
const technicalErrors: Record<string, Error> = {
    "file-size": multerError("LIMIT_FILE_SIZE"),
    "file-count": multerError("LIMIT_FILE_COUNT"),
    "unexpected-file": multerError("LIMIT_UNEXPECTED_FILE"),
    "other-file": multerError("LIMIT_PART_COUNT"),
    "duplicate": prismaError("P2002", { target: ["id"] }),
    "duplicate-index": prismaError("P2002", { driverAdapterError: { cause: { table: "tickets", constraint: { index: "tickets_idempotency_key_key" } } } }),
    "private-index": prismaError("P2002", { driverAdapterError: { cause: { constraint: { index: "internal_table_private_key" } } } }),
    "not-found": prismaError("P2025", { cause: technicalSecret }),
    "foreign-key": prismaError("P2003", { field_name: "internal_table_fkey" }),
    "unknown-prisma": unknownPrisma,
    "aborted": Object.assign(new Error(technicalSecret), { type: "request.aborted" }),
    "invalid-size": Object.assign(new Error(technicalSecret), { type: "request.size.invalid" }),
    "too-many-parameters": Object.assign(new Error(technicalSecret), { type: "parameters.too.many" }),
};

beforeAll(async () => {
    const app = express();
    app.use(express.json({ limit: "64b" }));
    app.get("/api/ping", (_req, res) => { res.json({ status: "ok" }); });
    app.get("/api/known", () => { throw CustomError.badRequest("Solicitud inválida", details, "VALIDATION_ERROR"); });
    app.get("/api/explicit", (_req, res) => {
        ErrorService.send(res, 403, "Acceso denegado", "FORBIDDEN");
    });
    app.get("/api/unexpected", async () => { throw unexpected; });
    app.get("/api/controller-error", (_req, res) => {
        ErrorService.handleApiError(unexpected, res);
    });
    app.get("/api/duplicate", () => { throw new UniqueConstraintError(["id"], { id: "duplicate" }); });
    app.get("/api/known-server", () => { throw CustomError.internalServer("No se pudo generar el token"); });
    app.get("/api/expired", () => { throw Object.assign(new Error("jwt expired"), { name: "TokenExpiredError" }); });
    app.get("/api/array-details", () => { throw CustomError.badRequest("Inválido", ["id"]); });
    for (const [path, error] of Object.entries(technicalErrors)) {
        app.get(`/api/technical/${path}`, () => { throw error; });
    }
    app.get("/api/technical-controller", (_req, res) => {
        ErrorService.handleApiError(technicalErrors["foreign-key"], res);
    });
    registerErrorMiddlewares(app);
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

describe("common API error handling", () => {
    it("preserves CustomError status, code, public message and details", async () => {
        expect(await call("/api/known")).toEqual({ status: 400, body: {
            ok: false, message: "Solicitud inválida", error: "Solicitud inválida",
            code: "VALIDATION_ERROR", statusCode: 400, details,
        } });
    });

    it("sends explicit contractual errors with null details", async () => {
        expect(await call("/api/explicit")).toEqual({ status: 403, body: {
            ok: false, message: "Acceso denegado", error: "Acceso denegado",
            code: "FORBIDDEN", statusCode: 403, details: null,
        } });
    });

    it("logs unexpected errors and hides their message and stack in both paths", async () => {
        const log = vi.spyOn(logger, "error").mockImplementation(() => undefined);
        try {
            for (const path of ["/api/unexpected", "/api/controller-error"]) {
                expect(await call(path)).toEqual({ status: 500, body: {
                    ok: false, message: "Ocurrió un error inesperado", error: "Ocurrió un error inesperado",
                    code: "INTERNAL_ERROR", statusCode: 500, details: null,
                } });
            }
            expect(log).toHaveBeenCalledTimes(2);
            expect(log).toHaveBeenCalledWith("Error de la API", unexpected);
        } finally {
            log.mockRestore();
        }
    });

    it("preserves the known domain duplicate-key translation", async () => {
        expect(await call("/api/duplicate")).toEqual({ status: 400, body: {
            ok: false, message: "Ya existe un registro con id", error: "Ya existe un registro con id",
            code: "DUPLICATE_KEY", statusCode: 400, details: { fields: ["id"], values: { id: "duplicate" } },
        } });
    });

    it("hides CustomError messages for status 500 while preserving the code", async () => {
        const log = vi.spyOn(logger, "error").mockImplementation(() => undefined);
        try {
            expect(await call("/api/known-server")).toEqual({ status: 500, body: {
                ok: false, message: "Ocurrió un error inesperado", error: "Ocurrió un error inesperado",
                code: "INTERNAL_ERROR", statusCode: 500, details: null,
            } });
        } finally {
            log.mockRestore();
        }
    });

    it("hides sensitive explicit status 500 messages and details and logs the original data", () => {
        const log = vi.spyOn(logger, "error").mockImplementation(() => undefined);
        const json = vi.fn();
        const status = vi.fn().mockReturnValue({ json });
        const res = { status } as unknown as Response;
        const message = "Sensitive database message";
        const sensitiveDetails = { secret: "private-token" };
        try {
            ErrorService.send(res, 500, message, "INTERNAL_ERROR", sensitiveDetails);
            expect(status).toHaveBeenCalledWith(500);
            expect(json).toHaveBeenCalledWith({
                ok: false, message: "Ocurrió un error inesperado", error: "Ocurrió un error inesperado",
                code: "INTERNAL_ERROR", statusCode: 500, details: null,
            });
            expect(log).toHaveBeenCalledWith("Error de la API", {
                statusCode: 500, message, code: "INTERNAL_ERROR", details: sensitiveDetails,
            });
        } finally {
            log.mockRestore();
        }
    });

    it("preserves the known expired-token translation", async () => {
        expect(await call("/api/expired")).toEqual({ status: 401, body: {
            ok: false, message: "El token ha expirado", error: "El token ha expirado",
            code: "TOKEN_EXPIRED", statusCode: 401, details: null,
        } });
    });

    it("normalizes array details to an object as in ADMIN", async () => {
        expect(await call("/api/array-details")).toMatchObject({ status: 400, body: { details: { items: ["id"] } } });
    });

    it("returns contractual 404 only for unmatched API paths", async () => {
        for (const path of ["/api", "/api/missing"]) {
            expect(await call(path)).toEqual({ status: 404, body: {
                ok: false, message: "Ruta no encontrada", error: "Ruta no encontrada",
                code: "NOT_FOUND", statusCode: 404, details: null,
            } });
        }
        expect(await call("/outside")).toEqual({ status: 404, body: { error: "Ruta no encontrada" } });
        expect(await call("/apix")).toEqual({ status: 404, body: { error: "Ruta no encontrada" } });
        expect(await call("/api/ping")).toEqual({ status: 200, body: { status: "ok" } });
    });

    it("preserves JSON parser error statuses without exposing the submitted body", async () => {
        const headers = { "Content-Type": "application/json" };
        expect(await call("/api/ping", { method: "POST", headers, body: "{secret" })).toEqual({ status: 400, body: {
            ok: false, message: "El cuerpo de la solicitud no es JSON válido", error: "El cuerpo de la solicitud no es JSON válido",
            code: "BAD_REQUEST", statusCode: 400, details: null,
        } });
        expect(await call("/api/ping", { method: "POST", headers, body: JSON.stringify({ secret: "x".repeat(100) }) })).toEqual({ status: 413, body: {
            ok: false, message: "El cuerpo de la solicitud es demasiado grande", error: "El cuerpo de la solicitud es demasiado grande",
            code: "PAYLOAD_TOO_LARGE", statusCode: 413, details: null,
        } });
        expect(await call("/api/ping", { method: "POST", headers: { "Content-Type": "application/json; charset=iso-8859-1" }, body: "{}" })).toEqual({ status: 415, body: {
            ok: false, message: "Formato de codificación no compatible", error: "Formato de codificación no compatible",
            code: "UNSUPPORTED_MEDIA_TYPE", statusCode: 415, details: null,
        } });
    });
});

describe("technical API errors", () => {
    const expectContract = (result: Awaited<ReturnType<typeof call>>, status: number, code: string, message: string, details: object | null = null) => {
        expect(result).toEqual({ status, body: {
            ok: false, message, error: message, code, statusCode: status, details,
        } });
        expect(JSON.stringify(result.body)).not.toContain(technicalSecret);
    };

    it.each([
        ["file-size", 413, "PAYLOAD_TOO_LARGE", "El archivo excede el tamaño permitido", "LIMIT_FILE_SIZE"],
        ["file-count", 400, "BAD_REQUEST", "Se enviaron demasiados archivos", "LIMIT_FILE_COUNT"],
        ["unexpected-file", 400, "BAD_REQUEST", "Campo de archivo no esperado", "LIMIT_UNEXPECTED_FILE"],
        ["other-file", 400, "BAD_REQUEST", "Archivo inválido", "LIMIT_PART_COUNT"],
    ] as const)("translates Multer shape %s without private metadata", async (path, status, code, message, multerCode) => {
        expectContract(await call(`/api/technical/${path}`), status, code, message, { code: multerCode });
    });

    it.each([
        ["duplicate", ["id"], "id"],
        ["duplicate-index", ["idempotency_key"], "idempotency_key"],
        ["private-index", [], "el valor"],
    ] as const)("preserves duplicate status and public fields for %s", async (path, fields, label) => {
        expectContract(await call(`/api/technical/${path}`), 400, "DUPLICATE_KEY", `Ya existe un registro con ${label}`, { fields, values: {} });
    });

    it("translates P2025 without metadata", async () => {
        expectContract(await call("/api/technical/not-found"), 404, "NOT_FOUND", "Registro no encontrado");
    });

    it("translates P2003 in both global and direct controller paths", async () => {
        for (const path of ["/api/technical/foreign-key", "/api/technical-controller"]) {
            expectContract(await call(path), 409, "CONFLICT", "El registro está relacionado con otros datos");
        }
        const contextual = CustomError.badRequest("Referencia inválida");
        expect(translatePrismaError(technicalErrors["foreign-key"], { foreignKey: contextual })).toBe(contextual);
    });

    it("hides unknown Prisma errors and logs the original cause", async () => {
        const log = vi.spyOn(logger, "error").mockImplementation(() => undefined);
        try {
            expectContract(await call("/api/technical/unknown-prisma"), 500, "INTERNAL_ERROR", "Ocurrió un error inesperado");
            expect(log).toHaveBeenCalledWith("Error de la API", unknownPrisma);
        } finally {
            log.mockRestore();
        }
    });

    it.each(["aborted", "invalid-size"])("translates parser error %s", async (path) => {
        expectContract(await call(`/api/technical/${path}`), 400, "BAD_REQUEST", "El cuerpo de la solicitud es inválido");
    });

    it("preserves the too-many-parameters parser status", async () => {
        expectContract(await call("/api/technical/too-many-parameters"), 413, "PAYLOAD_TOO_LARGE", "El cuerpo de la solicitud es demasiado grande");
    });

    it("translates unsupported content encoding without exposing the request", async () => {
        expectContract(await call("/api/ping", {
            method: "POST", headers: { "Content-Type": "application/json", "Content-Encoding": "unsupported" }, body: "{}",
        }), 415, "UNSUPPORTED_MEDIA_TYPE", "Formato de codificación no compatible");
    });
});
