import { z } from "./zod";

const CoordinatesSchema = z.union([
  z.array(z.number()),
  z.array(z.array(z.number())),
]);

export const ProjectSchema = z.strictObject({
  id: z.string(),
  nombre: z.string(),
  coordinates: CoordinatesSchema,
  ciudad: z.string(),
  direccion: z.string().optional(),
  identificador: z.string(),
  codigoProyecto: z.string().optional(),
  serverIp: z.string().optional(),
  serverMac: z.string().optional(),
  localApiBaseUrl: z.string().optional(),
  remoteSupport: z.strictObject({
    provider: z.string(), enabled: z.boolean(), baseUrl: z.string().optional(), groupId: z.string().optional(),
  }).nullable().optional(),
  img: z.string().optional(),
  descripcion: z.string().optional(),
  zonaHoraria: z.string().optional(),
  capacidad: z.number().nullable().optional(),
  estado: z.boolean(),
}).meta({ id: "Proyecto" });

export const DeviceSetupProjectSchema = ProjectSchema.extend({ _id: z.string() })
  .meta({ id: "DeviceSetupProyecto" });

const DateTimeSchema = z.string().datetime();
const optionalDeviceText = {
  fingerprint: z.string().optional(), cpuSerial: z.string().optional(), machineId: z.string().optional(),
  primaryMac: z.string().optional(), ipAddress: z.string().optional(), locationLabel: z.string().optional(),
};
export const ModuleSubmoduleSchema = z.strictObject({
  submoduloId: z.string(), nombre: z.string(), tipo: z.string(), identificador: z.string().optional(),
  ip: z.string().optional(), mac: z.string().optional(), ubicacion: z.string().optional(),
  coordinates: z.tuple([z.number(), z.number()]).optional(), descripcion: z.string().optional(), estado: z.boolean(),
});
export const ModuleDeviceBindingSchema = z.strictObject({
  fingerprint: z.string(), cpuSerial: z.string().optional(), machineId: z.string().optional(),
  primaryMac: z.string().optional(),
  deviceSecretHash: z.string().optional().meta({ description: "Hash técnico que la respuesta actual expone; nunca es el secreto en texto plano" }),
  deviceSecretIssuedAt: DateTimeSchema.optional(), boundAt: DateTimeSchema, lastSeenAt: DateTimeSchema,
});
export const ModuleDeviceBindingRequestSchema = z.strictObject({
  ...optionalDeviceText, fingerprint: z.string(), status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  requestedAt: DateTimeSchema, resolvedAt: DateTimeSchema.optional(), notes: z.string().optional(),
});
export const ModuleDeviceConnectionAuditSchema = z.strictObject({
  ...optionalDeviceText, socketId: z.string().optional(), status: z.enum(["APPROVED", "PENDING", "REJECTED"]),
  reason: z.string().optional(), attemptedAt: DateTimeSchema,
});
export const ModuleDeviceRuntimeSchema = z.strictObject({
  fingerprint: z.string().optional(), socketId: z.string().optional(), ipAddress: z.string().optional(),
  locationLabel: z.string().optional(),
  connectionStatus: z.enum(["CONNECTED", "DISCONNECTED", "PENDING", "REJECTED", "MISMATCH"]),
  isConnected: z.boolean(), isAuthorized: z.boolean(), connectedAt: DateTimeSchema.optional(),
  lastHeartbeatAt: DateTimeSchema.optional(), lastDisconnectAt: DateTimeSchema.optional(), message: z.string().optional(),
  releaseVersion: z.string().optional(), releasePlatform: z.string().optional(),
});
export const ModuleRemoteSupportSchema = z.strictObject({
  provider: z.enum(["MESHCENTRAL", "RUSTDESK", "VIGGO_REMOTE", "CUSTOM"]), enabled: z.boolean(),
  deviceName: z.string().optional(), deviceId: z.string().optional(), groupId: z.string().optional(),
  baseUrl: z.string().optional(), supportUrl: z.string().optional(), desktopUrl: z.string().optional(),
  terminalUrl: z.string().optional(), linkedAt: DateTimeSchema.optional(), updatedAt: DateTimeSchema.optional(),
});
export const ModuleEntitySchema = z.strictObject({
  id: z.string(),
  nombre: z.string(),
  proyecto: z.string(),
  tipo: z.string(),
  estado: z.boolean(),
  identificador: z.string(),
  ip: z.string().optional(),
  mac: z.string().optional(),
  ubicacion: z.string().optional(),
  coordinates: z.tuple([z.number(), z.number()]).optional(),
  descripcion: z.string().optional(),
  deviceBinding: ModuleDeviceBindingSchema.nullable().optional(),
  deviceBindingRequests: z.array(ModuleDeviceBindingRequestSchema),
  deviceConnectionAudit: ModuleDeviceConnectionAuditSchema.nullable().optional(),
  deviceRuntime: ModuleDeviceRuntimeSchema.nullable().optional(),
  remoteSupport: ModuleRemoteSupportSchema.nullable().optional(),
  submodulos: z.array(ModuleSubmoduleSchema),
});
export const ModuleSchema = ModuleEntitySchema.extend({
  capabilities: z.strictObject({
    canIssueTickets: z.boolean(), canValidateExit: z.boolean(), canChargePayments: z.boolean(),
    requiresDeviceBinding: z.boolean(), supportsRemoteSupport: z.boolean(),
  }),
}).meta({ id: "Modulo" });
export const DeviceSetupModuleSchema = ModuleEntitySchema.extend({ _id: z.string() })
  .meta({ id: "DeviceSetupModulo" });

export const PaginationSchema = z.strictObject({
  total: z.number().int(), page: z.number().int(), limit: z.number().int(), totalPages: z.number().int(),
});
