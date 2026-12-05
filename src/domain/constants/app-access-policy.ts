import { AUTH_ROLES, type UserRole } from "./auth-roles";

const OPERATIVE_WEB_ROLES = new Set<UserRole>([
  AUTH_ROLES.ADMIN,
  AUTH_ROLES.SUPER,
]);

export const isRoleAllowedForOperativeWeb = (role: UserRole): boolean =>
  OPERATIVE_WEB_ROLES.has(role);
