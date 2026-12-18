import { ErrorService } from "../helpers/error.service";
import { buildAuthRepository, buildPermissionProfileRepository } from "../dependencies/repositories.dependencies";
import { NextFunction, Request, Response } from "express";

import { JwtPlugin } from "../../config/plugins/jwt.plugin";

import {
  hasUserModuleAccess,
  hasModuleLevel,
  levelForMethod,
  isRoleAllowedForOperativeWeb,
  isUserRole,
  isWebOperativeApp,
  normalizeUserApps,
  normalizeUserParkings,
  type UserAppAccess,
  type UserModuleAccess,
  type ModuleLevels,
  type PermissionLevel,
  type UserRole,
  type WebOperativeApp,
} from "../../domain/constants";

import { CustomError } from "../../domain/errors/custom.error";
import type { ProjectAccess } from "../../domain/entities/auth/project-access";


type AuthenticatedUser = {
  id: string;
  nombre?: string;
  apellido?: string;
  rol: UserRole;
  parkings: string[];
  modules: UserModuleAccess[];
  moduleLevels: ModuleLevels;
  allowedApps: UserAppAccess[];
};

type AuthenticatedRequest = Request & {
  uid?: string;
  authApp?: WebOperativeApp;
  localProjectId?: string;
  usuario?: AuthenticatedUser;
};

type AuthTokenPayload = {
  id: string;
  app: WebOperativeApp;
};

const authRepository = buildAuthRepository();

const permissionProfileRepository = buildPermissionProfileRepository();

const getRequestToken = (req: Request): string | undefined => {
  const authorization = req.header("Authorization");

  if (authorization?.startsWith("Bearer ")) {
    const token = authorization.slice("Bearer ".length).trim();

    return token || undefined;
  }

  const legacyToken = req.header("x-token")?.trim();

  return legacyToken || undefined;
};

const parseAuthTokenPayload = (payload: unknown): AuthTokenPayload | null => {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const record = payload as Record<string, unknown>;

  const id = String(record.id ?? "").trim();
  const app = record.app;

  if (!id || !isWebOperativeApp(app)) {
    return null;
  }

  return {
    id,
    app,
  };
};

const normalizeRole = (value: unknown): UserRole | null => {
  return isUserRole(value) ? value : null;
};

export const getAuthenticatedRequestUser = (
  req: Request,
): AuthenticatedRequest["usuario"] => {
  return (req as AuthenticatedRequest).usuario;
};

export const getAuthenticatedRequestApp = (
  req: Request,
): WebOperativeApp | undefined => {
  return (req as AuthenticatedRequest).authApp;
};

export const getAllowedProjectIdsFromRequest = (req: Request): string[] => {
  const authRequest = req as AuthenticatedRequest;
  const authUser = authRequest.usuario;

  if (authRequest.localProjectId) {
    // En Operativo manda la instalacion: todos los usuarios autenticados
    // trabajan sobre su unico proyecto local; el rol/perfil limita funciones.
    return authUser ? [authRequest.localProjectId] : [];
  }

  return authUser?.parkings ?? [];
};

export const isSuperAdminRequest = (req: Request): boolean => {
  const authRequest = req as AuthenticatedRequest;

  // SUPER conserva sus privilegios funcionales, pero no puede salir del
  // proyecto fisicamente vinculado a una instalacion operativa.
  return (
    getAuthenticatedRequestUser(req)?.rol === "SUPER_ROLE" &&
    !authRequest.localProjectId
  );
};

/**
 * The parkings the authenticated user may see, for services to apply (no `req` there). With a
 * linked installation it is only that installation's parking, for every role.
 */
export const projectAccessFromRequest = (req: Request): ProjectAccess => ({
  all: isSuperAdminRequest(req),
  allowed: getAllowedProjectIdsFromRequest(req),
});

export const canAccessProjectFromRequest = (
  req: Request,
  projectId: string,
): boolean => {
  const normalizedProjectId = String(projectId ?? "").trim();

  if (!normalizedProjectId) {
    return false;
  }

  const localProjectId = (req as AuthenticatedRequest).localProjectId;
  if (localProjectId && normalizedProjectId !== localProjectId) return false;

  if (isSuperAdminRequest(req)) return true;

  return getAllowedProjectIdsFromRequest(req).includes(normalizedProjectId);
};

export const ensureProjectAccessFromRequest = (
  req: Request,
  projectId: string,
): void => {
  if (!canAccessProjectFromRequest(req, projectId)) {
    throw CustomError.forbidden("No tienes acceso al proyecto solicitado");
  }
};

export class AuthMiddleware {
  static requireAuth = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const token = getRequestToken(req);

      if (!token) {
        return ErrorService.send(res, 401, "Token no proporcionado", "UNAUTHORIZED");
      }

      const rawPayload = await JwtPlugin.validateToken(token);

      const payload = parseAuthTokenPayload(rawPayload);

      if (!payload) {
        return ErrorService.send(res, 401, "Token no válido", "UNAUTHORIZED");
      }

      const usuario = await authRepository.findById(payload.id);

      if (!usuario || !usuario.estado) {
        return ErrorService.send(res, 401, "Usuario no encontrado o inactivo", "UNAUTHORIZED");
      }

      if (!usuario.emailValidated) {
        return ErrorService.send(res, 403, "La cuenta aún no ha sido validada", "FORBIDDEN");
      }

      const normalizedRole = normalizeRole(usuario.rol);

      if (!normalizedRole) {
        return ErrorService.send(res, 403, "Rol inválido", "FORBIDDEN");
      }

      if (!isRoleAllowedForOperativeWeb(normalizedRole)) {
        return ErrorService.send(res, 403, "El rol del usuario no permite acceder al Web Operativo", "FORBIDDEN");
      }

      const allowedApps = normalizeUserApps(usuario.allowedApps);

      if (!allowedApps.includes(payload.app)) {
        return ErrorService.send(res, 403, "El usuario no tiene acceso al Web Operativo", "FORBIDDEN");
      }

      const assignment = usuario.appPermissions.find(
        (permission) => permission.app === payload.app,
      );

      if (!assignment) {
        return ErrorService.send(res, 403, "El usuario no tiene un perfil de permisos asignado para el Web Operativo", "FORBIDDEN");
      }

      const permissionProfile = await permissionProfileRepository.findById(
        assignment.permissionProfileId,
      );

      if (!permissionProfile) {
        return ErrorService.send(res, 403, "El perfil de permisos asignado no existe localmente", "FORBIDDEN");
      }

      if (permissionProfile.app !== payload.app) {
        return ErrorService.send(res, 403, "El perfil asignado no corresponde al Web Operativo", "FORBIDDEN");
      }

      if (!permissionProfile.estado) {
        return ErrorService.send(res, 403, "El perfil de permisos asignado está inactivo", "FORBIDDEN");
      }

      const authRequest = req as AuthenticatedRequest;

      authRequest.uid = usuario.id;
      authRequest.authApp = payload.app;

      authRequest.usuario = {
        id: usuario.id,
        nombre: usuario.nombre,
        apellido: usuario.apellido,
        rol: normalizedRole,
        parkings: normalizeUserParkings(usuario.parkings),
        modules: [...permissionProfile.modules],
        moduleLevels: permissionProfile.levels,
        allowedApps,
      };

      return next();
    } catch (_error) {
      return ErrorService.send(res, 401, "No autorizado", "UNAUTHORIZED");
    }
  };

  static requireRoles = (...allowedRoles: UserRole[]) => {
    return Object.assign((req: Request, res: Response, next: NextFunction) => {
      const authRequest = req as AuthenticatedRequest;

      if (!authRequest.usuario) {
        return ErrorService.send(res, 401, "No autorizado", "UNAUTHORIZED");
      }

      if (!allowedRoles.includes(authRequest.usuario.rol)) {
        return ErrorService.send(res, 403, "No tienes permisos para realizar esta acción", "FORBIDDEN");
      }

      return next();
    }, { allowedRoles });
  };

  static requireModules = (...allowedModules: UserModuleAccess[]) =>
    AuthMiddleware.requireModuleLevelForMethod(undefined, ...allowedModules);

  static requireModuleLevel = (level: PermissionLevel, ...allowedModules: UserModuleAccess[]) =>
    AuthMiddleware.requireModuleLevelForMethod(level, ...allowedModules);

  private static requireModuleLevelForMethod = (
    fixedLevel: PermissionLevel | undefined,
    ...allowedModules: UserModuleAccess[]
  ) => {
    const middleware = (req: Request, res: Response, next: NextFunction) => {
      const authRequest = req as AuthenticatedRequest;

      if (!authRequest.usuario) {
        return ErrorService.send(res, 401, "No autorizado", "UNAUTHORIZED");
      }

      if (allowedModules.length === 0) {
        return next();
      }

      if (authRequest.usuario.rol === "SUPER_ROLE") {
        return next();
      }

      const usuario = authRequest.usuario;
      const required = fixedLevel ?? levelForMethod(req.method);

      const hasAccess = allowedModules.some((module) =>
        hasUserModuleAccess(usuario.modules, module) && hasModuleLevel(usuario.moduleLevels, module, required),
      );

      if (!hasAccess) {
        const hasModule = allowedModules.some((module) => hasUserModuleAccess(usuario.modules, module));
        if (hasModule) {
          return ErrorService.send(res, 403, "Tu perfil no permite esta acción", "FORBIDDEN");
        }
        return ErrorService.send(res, 403, "No tienes permisos para realizar esta acción", "FORBIDDEN");
      }

      return next();
    };

    return Object.assign(middleware, {
      allowedModules,
      ...(fixedLevel ? { requiredModuleLevel: fixedLevel } : {}),
    });
  };
}
