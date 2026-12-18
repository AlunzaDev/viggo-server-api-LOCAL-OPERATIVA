import { AUTH_ROLE_VALUES, AVAILABLE_USER_MODULES, PERMISSION_LEVELS, USER_APP_VALUES } from "../../domain/constants";
import { z } from "./zod";

const UserRoleSchema = z.enum(AUTH_ROLE_VALUES);
const UserAppSchema = z.enum(USER_APP_VALUES);
const UserModuleSchema = z.enum(AVAILABLE_USER_MODULES);

export const UserAppPermissionSchema = z.strictObject({
  app: UserAppSchema,
  permissionProfileId: z.string(),
});

export const LocalUserSchema = z.strictObject({
  id: z.string(),
  nombre: z.string(),
  apellido: z.string(),
  correo: z.string(),
  telefono: z.string(),
  rol: UserRoleSchema,
  estado: z.boolean(),
  parkings: z.array(z.string()),
  allowedApps: z.array(UserAppSchema),
  appPermissions: z.array(UserAppPermissionSchema),
}).meta({ id: "LocalUser" });

export const SessionUserSchema = LocalUserSchema.extend({
  coordinates: z.array(z.number()).optional(),
  emailValidated: z.boolean(),
  nacimiento: z.number().optional(),
  img: z.string().optional(),
  google: z.boolean(),
  barrierBlasterHighScore: z.number().int(),
  permissionProfileId: z.string(),
  modules: z.array(UserModuleSchema),
  moduleLevels: z.partialRecord(UserModuleSchema, z.enum(PERMISSION_LEVELS)),
}).meta({ id: "SessionUser" });

export const AuthSessionSchema = z.strictObject({
  token: z.string().meta({ description: "JWT de sesión consumido por el Web Operativo" }),
  usuario: SessionUserSchema,
}).meta({ id: "AuthSession" });

export const LocalUserListSchema = z.strictObject({
  items: z.array(LocalUserSchema),
  total: z.number().int(),
}).meta({ id: "LocalUserList" });
