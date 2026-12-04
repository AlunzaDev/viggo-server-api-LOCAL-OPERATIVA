import type { PermissionProfileEntity } from "../../entities/auth/permission-profile.entity";
import { isRoleAllowedForOperativeWeb, isWebOperativeApp, type WebOperativeApp } from "../../constants";
import type { UsuarioEntity, UserAppPermission } from "../../entities/auth/usuario.entity";
import { CustomError } from "../../errors/custom.error";

export function ensureWebOperativeApp(app: unknown): asserts app is WebOperativeApp {
  if (!isWebOperativeApp(app)) {
    throw CustomError.forbidden(
      "Esta API solo permite el acceso desde el Web Operativo",
    );
  }
}

export function ensureUserCanOperate(
  usuario: Pick<UsuarioEntity, "estado" | "emailValidated" | "allowedApps" | "rol">,
  app: WebOperativeApp,
): void {
  ensureWebOperativeApp(app);

  if (!usuario.estado) {
    throw CustomError.forbidden("Usuario inactivo");
  }

  if (!usuario.emailValidated) {
    throw CustomError.forbidden("La cuenta aún no ha sido validada");
  }

  if (!usuario.allowedApps.includes(app)) {
    throw CustomError.forbidden(
      "El usuario no tiene acceso al Web Operativo",
    );
  }

  if (!isRoleAllowedForOperativeWeb(usuario.rol)) {
    throw CustomError.forbidden(
      "El rol del usuario no permite acceder al Web Operativo",
    );
  }
}

export function requireOperativePermissionAssignment(permissions: UserAppPermission[], app: WebOperativeApp): UserAppPermission {
  const assignment = permissions.find(
    (permission) => permission.app === app,
  );

  if (!assignment) {
    throw CustomError.forbidden(
      "El usuario no tiene un perfil de permisos asignado para el Web Operativo",
    );
  }

  return assignment;
}

export function assertOperativePermissionProfile<T extends Pick<PermissionProfileEntity, "app" | "estado">>(profile: T | null, app: WebOperativeApp): asserts profile is T {
  if (!profile) {
    throw CustomError.forbidden(
      "El perfil de permisos asignado no existe localmente",
    );
  }

  if (profile.app !== app) {
    throw CustomError.forbidden(
      "El perfil asignado no corresponde al Web Operativo",
    );
  }

  if (!profile.estado) {
    throw CustomError.forbidden(
      "El perfil de permisos asignado está inactivo",
    );
  }
}
