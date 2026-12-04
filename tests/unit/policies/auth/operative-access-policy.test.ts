import { describe, expect, it } from "vitest";
import { AUTH_ROLES, USER_APPS } from "../../../../src/domain/constants";
import type { UsuarioEntity } from "../../../../src/domain/entities/auth/usuario.entity";
import { assertOperativePermissionProfile, ensureUserCanOperate, ensureWebOperativeApp, requireOperativePermissionAssignment } from "../../../../src/domain/policies/auth/operative-access-policy";

const app = USER_APPS.OPERATIVE_WEB;
const user: Pick<UsuarioEntity, "estado" | "emailValidated" | "allowedApps" | "rol"> = {
  estado: true, emailValidated: true, allowedApps: [app], rol: AUTH_ROLES.ADMIN,
};

describe("operative access policy", () => {
  it("permits active validated ADMIN and SUPER users with web access", () => {
    expect(() => ensureUserCanOperate(user, app)).not.toThrow();
    expect(() => ensureUserCanOperate({ ...user, rol: AUTH_ROLES.SUPER }, app)).not.toThrow();
  });

  it("rejects non-operative applications before user validation", () => {
    for (const invalid of [USER_APPS.ADMIN_WEB, USER_APPS.OPERATIVE_MOBILE, undefined, 123]) {
      expect(() => ensureWebOperativeApp(invalid)).toThrow(expect.objectContaining({ statusCode: 403, message: "Esta API solo permite el acceso desde el Web Operativo" }));
    }
  });

  it("preserves the denial order and messages for user status, email, application and role", () => {
    expect(() => ensureUserCanOperate({ ...user, estado: false, emailValidated: false }, app)).toThrow("Usuario inactivo");
    expect(() => ensureUserCanOperate({ ...user, emailValidated: false }, app)).toThrow("La cuenta aún no ha sido validada");
    expect(() => ensureUserCanOperate({ ...user, allowedApps: [], rol: AUTH_ROLES.CLIENT }, app)).toThrow("El usuario no tiene acceso al Web Operativo");
    for (const rol of [AUTH_ROLES.CLIENT, AUTH_ROLES.PENSION]) {
      expect(() => ensureUserCanOperate({ ...user, rol }, app)).toThrow("El rol del usuario no permite acceder al Web Operativo");
    }
  });

  it("requires an assignment for the actual application and a matching active profile", () => {
    const assignment = { app, permissionProfileId: "profile-1" };
    const other = { app: USER_APPS.ADMIN_WEB, permissionProfileId: "profile-2" };
    expect(requireOperativePermissionAssignment([other, assignment], app)).toBe(assignment);
    expect(() => requireOperativePermissionAssignment([other], app)).toThrow("El usuario no tiene un perfil de permisos asignado para el Web Operativo");
    expect(() => assertOperativePermissionProfile(null, app)).toThrow("El perfil de permisos asignado no existe localmente");
    expect(() => assertOperativePermissionProfile({ app: USER_APPS.ADMIN_WEB, estado: false }, app)).toThrow("El perfil asignado no corresponde al Web Operativo");
    expect(() => assertOperativePermissionProfile({ app, estado: false }, app)).toThrow("El perfil de permisos asignado está inactivo");
    expect(() => assertOperativePermissionProfile({ app, estado: true }, app)).not.toThrow();
  });
});
