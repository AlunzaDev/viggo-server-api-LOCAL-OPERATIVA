import type { Router } from "express";
import { AuthMiddleware } from "../middlewares/auth.middleware";
import { requireSyncAuth } from "../middlewares/sync-auth.middleware";
import { levelForMethod, type PermissionLevel } from "../../domain/constants";

export type RouteAccess = {
  auth: "session" | "sync" | "public";
  roles: readonly string[] | "any";
  modules: readonly (readonly string[])[];
  level?: PermissionLevel;
};

type Layer = {
  route?: { path: string; methods: Record<string, boolean>; stack: { handle: unknown }[] };
  handle: { stack?: Layer[]; allowedRoles?: readonly string[]; allowedModules?: readonly string[]; requiredModuleLevel?: PermissionLevel };
  rawPath?: unknown;
};

const intersect = (current: readonly string[] | "any", allowed: readonly string[]) =>
  [...new Set(current === "any" ? allowed : current.filter((value) => allowed.includes(value)))].sort();

const accessOf = (handles: unknown[], method: string): RouteAccess => {
  let auth: RouteAccess["auth"] = "public";
  let roles: RouteAccess["roles"] = "any";
  const modules: string[][] = [];
  let level: PermissionLevel | undefined;
  for (const handle of handles) {
    if (handle === AuthMiddleware.requireAuth) auth = "session";
    if (handle === requireSyncAuth) auth = "sync";
    const metadata = handle as Layer["handle"];
    if (metadata.allowedRoles) { roles = intersect(roles, metadata.allowedRoles); auth = "session"; }
    if (metadata.allowedModules) auth = "session";
    if (metadata.requiredModuleLevel) level = metadata.requiredModuleLevel;
    if (metadata.allowedModules?.length) {
      const group = [...new Set(metadata.allowedModules)].sort();
      if (!modules.some((existing) => JSON.stringify(existing) === JSON.stringify(group))) modules.push(group);
    }
  }
  modules.sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
  if (modules.length && !level) level = levelForMethod(method);
  return { auth, roles, modules, ...(level ? { level } : {}) };
};

const join = (prefix: string, path: string) => `${prefix}${path === "/" ? "" : path}` || "/";

/** Every route of the router with the access its middlewares require. */
export const routeInventory = (router: Router, prefix = "", inherited: unknown[] = []): Map<string, RouteAccess> => {
  const result = new Map<string, RouteAccess>();
  const stack = (router as unknown as { stack: Layer[] }).stack;
  const routerLevel = [...inherited];
  const scoped = new Map<string, unknown[]>();
  for (const layer of stack) {
    if (layer.route) {
      const path = join(prefix, layer.route.path);
      const handles = [...routerLevel, ...layer.route.stack.map((entry) => entry.handle)];
      for (const method of Object.keys(layer.route.methods)) {
        if (layer.route.methods[method]) result.set(`${method.toUpperCase()} ${path}`, accessOf(handles, method.toUpperCase()));
      }
      continue;
    }
    const mount = typeof layer.rawPath === "string" ? layer.rawPath : "";
    const scope = mount === "/" ? "" : mount;
    const path = join(prefix, scope);
    if (layer.handle.stack) {
      for (const [key, value] of routeInventory(layer.handle as unknown as Router, path, [...routerLevel, ...(scoped.get(scope) ?? [])])) {
        result.set(key, value);
      }
    } else if (scope) {
      scoped.set(scope, [...(scoped.get(scope) ?? []), layer.handle]);
    } else {
      routerLevel.push(layer.handle);
    }
  }
  return result;
};
