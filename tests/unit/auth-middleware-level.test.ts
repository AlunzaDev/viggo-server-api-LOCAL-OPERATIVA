import type { Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { AuthMiddleware } from "../../src/presentation/middlewares/auth.middleware";

const request = (method: string, modules: string[], moduleLevels: Record<string, string>, rol = "ADMIN_ROLE") => ({
  method,
  usuario: { modules, moduleLevels, rol },
}) as never;

type TestResponse = Response & { statusCode?: number; body?: { message?: string } };

const response = (): TestResponse => {
  const result = {} as TestResponse;
  result.status = vi.fn((statusCode: number) => {
    result.statusCode = statusCode;
    return result;
  });
  result.json = vi.fn((body: { message?: string }) => {
    result.body = body;
    return result;
  });
  return result;
};

describe("AuthMiddleware niveles de módulo", () => {
  it("rechaza un nivel insuficiente con el mensaje de perfil", () => {
    const res = response();
    const next = vi.fn();
    AuthMiddleware.requireModules("tickets")(request("POST", ["tickets"], { tickets: "view" }), res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
    expect(res.body?.message).toBe("Tu perfil no permite esta acción");
  });

  it("conserva el mensaje de siempre cuando no tiene el módulo", () => {
    const res = response();
    AuthMiddleware.requireModules("tickets")(request("GET", [], {}), res, vi.fn());
    expect(res.statusCode).toBe(403);
    expect(res.body?.message).toBe("No tienes permisos para realizar esta acción");
  });

  it("deja pasar un nivel mayor y a SUPER_ROLE sin módulos", () => {
    const next = vi.fn();
    AuthMiddleware.requireModules("tickets")(request("POST", ["tickets"], { tickets: "full" }), response(), next);
    expect(next).toHaveBeenCalledOnce();

    const superNext = vi.fn();
    AuthMiddleware.requireModules("tickets")(request("DELETE", [], {}, "SUPER_ROLE"), response(), superNext);
    expect(superNext).toHaveBeenCalledOnce();
  });

  it("aplica el nivel fijado a mano sin importar el método", () => {
    const rejected = response();
    AuthMiddleware.requireModuleLevel("full", "tickets")(request("PUT", ["tickets"], { tickets: "edit" }), rejected, vi.fn());
    expect(rejected.body?.message).toBe("Tu perfil no permite esta acción");

    const next = vi.fn();
    AuthMiddleware.requireModuleLevel("view", "tickets")(request("DELETE", ["tickets"], { tickets: "view" }), response(), next);
    expect(next).toHaveBeenCalledOnce();
  });

  it("deja el nivel fijado como metadato para el inventario de rutas", () => {
    const fixed = AuthMiddleware.requireModuleLevel("full", "tickets");
    expect(fixed.allowedModules).toEqual(["tickets"]);
    expect(fixed.requiredModuleLevel).toBe("full");
    expect("requiredModuleLevel" in AuthMiddleware.requireModules("tickets")).toBe(false);
  });
});
