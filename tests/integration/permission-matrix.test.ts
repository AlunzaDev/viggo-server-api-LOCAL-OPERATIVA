import express from "express";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { JwtPlugin } from "../../src/config/plugins/jwt.plugin";
import { PostgresDatabase } from "../../src/data/postgres";
import { AUTH_ROLE_VALUES, AVAILABLE_USER_MODULES, isRoleAllowedForOperativeWeb, type UserRole } from "../../src/domain/constants";
import { AppRoutes } from "../../src/presentation/routes/routes";
import { routeInventory, type RouteAccess } from "../../src/presentation/routes/route-inventory";

// Every route of the inventory, called as every role, checked against the access it declares.
const { projectId } = vi.hoisted(() => ({ projectId: crypto.randomUUID() }));

// The linked installation is replaced by a fixed project so the matrix does not depend on it.
vi.mock("../../src/presentation/dependencies/installation.dependencies", async (original) => ({
  ...(await original<object>()),
  buildLocalProjectScopeMiddleware: () => ({
    requireLinkedProject: (req: express.Request, _res: express.Response, next: express.NextFunction) => {
      (req as express.Request & { localProjectId: string }).localProjectId = projectId;
      next();
    },
  }),
}));

// Routes with effects outside the request (reset, flush, cloud calls, remote support):
// only their denials are checked, never an allowed call.
const SIDE_EFFECTS = new Set([
  "POST /api/installation/reset",
  "POST /api/monthly-flush/admin/run",
  "POST /api/config/sync-now",
  "POST /api/modulos/remote-support/session-url",
  "POST /api/modulos/:id/remote-support/resolve-device",
  "POST /api/modulos/:id/remote-support/session-url",
]);

const ACCESS_DENIALS = new Set([
  "No tienes permisos para realizar esta acción",
  "Tu perfil no permite esta acción",
  "El rol del usuario no permite acceder al Web Operativo",
  "El usuario no tiene acceso al Web Operativo",
]);

const db = () => PostgresDatabase.client;
const tag = randomUUID().slice(0, 8);
const profiles = { all: randomUUID(), none: randomUUID() };
const levelProfiles = { view: randomUUID(), edit: randomUUID() };
const users = new Map<string, { id: string; token: string }>();
const levelUsers = new Map<"view" | "edit", { id: string; token: string }>();
const inventory = [...routeInventory(AppRoutes.routes)];
const sessionRoutes = inventory.filter(([, access]) => access.auth === "session");
let server: Server;
let base = "";

const fillParams = (path: string) =>
  path.replace(/^\/api\/proyectos\/:id$/, `/api/proyectos/${projectId}`).replace(/:(\w+)/g, (_match, name: string) => (/^(proyectoId|projectId)$/.test(name) ? projectId : randomUUID()));

const call = async (key: string, token?: string) => {
  const [method, path] = key.split(" ");
  const response = await fetch(`${base}${fillParams(path)}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(method === "GET" ? {} : { "Content-Type": "application/json" }) },
    body: method === "GET" ? undefined : "{}",
  });
  const text = await response.text();
  let body: Record<string, unknown>;
  try { body = text ? JSON.parse(text) : {}; } catch { body = {}; }
  return { status: response.status, error: String(body.error ?? "") };
};

const expectedDenial = (access: RouteAccess, role: UserRole, withModules: boolean): string | null => {
  if (!isRoleAllowedForOperativeWeb(role)) return "El rol del usuario no permite acceder al Web Operativo";
  if (access.roles !== "any" && !access.roles.includes(role)) return "No tienes permisos para realizar esta acción";
  if (!withModules && role !== "SUPER_ROLE" && access.modules.length) return "No tienes permisos para realizar esta acción";
  return null;
};

const createUser = async (key: string, rol: UserRole, profileId: string) => {
  const id = randomUUID();
  await db().usuario.create({ data: {
    id, nombre: key, apellido: tag, correo: `${id}@viggo.test`, telefono: id.slice(0, 10),
    password: "hash", rol, emailValidated: true, allowedApps: ["OPERATIVE_WEB"],
    appPermissions: { create: { app: "OPERATIVE_WEB", permissionProfileId: profileId } },
  } });
  users.set(key, { id, token: String(await JwtPlugin.generateToken({ id, app: "OPERATIVE_WEB" })) });
};

describe("matriz de permisos (OPERATIVO)", () => {
  beforeAll(async () => {
    await PostgresDatabase.connect({ databaseUrl: process.env.DATABASE_URL!, poolMax: 4 });
    await db().proyecto.create({ data: { id: projectId, nombre: `Matriz ${tag}`, coordinates: [0, 0], ciudad: "GDL", identificador: `matriz-${tag}` } });
    await db().permissionProfile.create({ data: { id: profiles.all, app: "OPERATIVE_WEB", nombre: `todo-${tag}`, modules: [...AVAILABLE_USER_MODULES] } });
    await db().permissionProfile.create({ data: { id: profiles.none, app: "OPERATIVE_WEB", nombre: `nada-${tag}`, modules: [] } });
    for (const level of ["view", "edit"] as const) await db().permissionProfile.create({ data: { id: levelProfiles[level], app: "OPERATIVE_WEB", nombre: `${level}-${tag}`, modules: [...AVAILABLE_USER_MODULES], levels: Object.fromEntries(AVAILABLE_USER_MODULES.map((module) => [module, level])) } });
    for (const role of AUTH_ROLE_VALUES) await createUser(role, role, profiles.all);
    await createUser("sin-modulos", "ADMIN_ROLE", profiles.none);
    for (const level of ["view", "edit"] as const) {
      await createUser(`nivel-${level}`, "ADMIN_ROLE", levelProfiles[level]);
      levelUsers.set(level, users.get(`nivel-${level}`)!);
    }

    const app = express();
    app.use(express.json());
    app.use(AppRoutes.routes);
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    const ids = [...users.values()].map((user) => user.id);
    await db().usuarioAppPermission.deleteMany({ where: { usuarioId: { in: ids } } });
    await db().usuario.deleteMany({ where: { id: { in: ids } } });
    await db().permissionProfile.deleteMany({ where: { id: { in: [...Object.values(profiles), ...Object.values(levelProfiles)] } } });
    await db().proyecto.deleteMany({ where: { id: projectId } });
    await PostgresDatabase.disconnect();
  });

  it("el inventario tiene rutas con sesión y de sincronización", () => {
    expect(sessionRoutes.length).toBeGreaterThan(50);
    expect(inventory.some(([, access]) => access.auth === "sync")).toBe(true);
  });

  it("sin credenciales, toda ruta con sesión o de sincronización se rechaza", async () => {
    for (const [key, access] of inventory) {
      if (access.auth === "public") continue;
      const { status } = await call(key);
      // An unlinked installation answers 503 to sync calls before checking the token.
      const allowed = access.auth === "sync" ? [401, 503] : [401];
      expect(allowed, key).toContain(status);
    }
  }, 120_000);

  it("cada rol recibe exactamente el acceso que declara la ruta", async () => {
    for (const [key, access] of sessionRoutes) {
      for (const role of AUTH_ROLE_VALUES) {
        const denial = expectedDenial(access, role, true);
        if (!denial && SIDE_EFFECTS.has(key)) continue;
        const { status, error } = await call(key, users.get(role)!.token);
        if (denial) expect({ key, role, status, error }).toEqual({ key, role, status: 403, error: denial });
        else expect(ACCESS_DENIALS.has(error) || status === 401, `${key} ${role}: ${status} ${error}`).toBe(false);
      }
    }
  }, 120_000);

  it("los módulos del perfil se exigen", async () => {
    const token = users.get("sin-modulos")!.token;
    for (const [key, access] of sessionRoutes) {
      const denial = expectedDenial(access, "ADMIN_ROLE", false);
      if (!denial && SIDE_EFFECTS.has(key)) continue;
      const { status, error } = await call(key, token);
      if (denial) expect({ key, status, error }).toEqual({ key, status: 403, error: denial });
      else expect(ACCESS_DENIALS.has(error) || status === 401, `${key}: ${status} ${error}`).toBe(false);
    }
  }, 120_000);

  it("los niveles del perfil se exigen", async () => {
    const rank = { view: 0, edit: 1, full: 2 } as const;
    const failures: string[] = [];
    for (const level of ["view", "edit"] as const) {
      for (const [key, access] of sessionRoutes) {
        if (access.roles !== "any" && !access.roles.includes("ADMIN_ROLE")) continue;
        const { status, error } = await call(key, levelUsers.get(level)!.token);
        if (rank[level] < rank[access.level!]) {
          if (status !== 403 || error !== "Tu perfil no permite esta acción") failures.push(`${key}/${level}: ${status} ${error}`);
        } else if (status === 401 || ACCESS_DENIALS.has(error)) {
          failures.push(`${key}/${level}: ${status} ${error}`);
        }
      }
    }
    expect(failures).toEqual([]);
  }, 120_000);
});
