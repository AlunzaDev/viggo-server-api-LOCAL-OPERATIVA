import { SUBMODULE_TYPES } from "@alunzadev/viggo-contracts";
import { CustomError } from "../../errors/custom.error";
import {
    parseRemoteSupportProvider,
    RemoteSupportProvider,
} from "./remote-support.entity";
import { ModuleType, parseModuleType } from "./module-type.entity";
import {
    getModuleTypeCapabilities,
    ModuleTypeCapabilities,
} from "./module-type-capabilities.entity";

export const MODULE_SUBMODULE_TYPES = SUBMODULE_TYPES;

export type ModuleSubmoduleType = (typeof MODULE_SUBMODULE_TYPES)[number];

export interface ModuleSubmodule {
    submoduloId: string;
    nombre: string;
    tipo: ModuleSubmoduleType;
    identificador?: string;
    ip?: string;
    mac?: string;
    ubicacion?: string;
    coordinates?: [number, number];
    descripcion?: string;
    estado: boolean;
}

export interface ModuleDeviceBinding {
    fingerprint: string;
    cpuSerial?: string;
    machineId?: string;
    primaryMac?: string;
    deviceSecretHash?: string;
    deviceSecretIssuedAt?: Date;
    boundAt: Date;
    lastSeenAt: Date;
}

export type ModuleDeviceBindingRequestStatus =
    | "PENDING"
    | "APPROVED"
    | "REJECTED";

export interface ModuleDeviceBindingRequest {
    fingerprint: string;
    cpuSerial?: string;
    machineId?: string;
    primaryMac?: string;
    ipAddress?: string;
    locationLabel?: string;
    status: ModuleDeviceBindingRequestStatus;
    requestedAt: Date;
    resolvedAt?: Date;
    notes?: string;
}

export type ModuleDeviceConnectionAuditStatus =
    | "APPROVED"
    | "PENDING"
    | "REJECTED";

export type ModuleDeviceRuntimeConnectionStatus =
    | "CONNECTED"
    | "DISCONNECTED"
    | "PENDING"
    | "REJECTED"
    | "MISMATCH";

export interface ModuleDeviceConnectionAudit {
    fingerprint?: string;
    cpuSerial?: string;
    machineId?: string;
    primaryMac?: string;
    ipAddress?: string;
    locationLabel?: string;
    socketId?: string;
    status: ModuleDeviceConnectionAuditStatus;
    reason?: string;
    attemptedAt: Date;
}

export interface ModuleDeviceRuntime {
    fingerprint?: string;
    socketId?: string;
    ipAddress?: string;
    locationLabel?: string;
    connectionStatus: ModuleDeviceRuntimeConnectionStatus;
    isConnected: boolean;
    isAuthorized: boolean;
    connectedAt?: Date;
    lastHeartbeatAt?: Date;
    lastDisconnectAt?: Date;
    message?: string;
    releaseVersion?: string;
    releasePlatform?: string;
}

export type ModuleRemoteSupportProvider = RemoteSupportProvider;

export interface ModuleRemoteSupport {
    provider: ModuleRemoteSupportProvider;
    enabled: boolean;
    deviceName?: string;
    deviceId?: string;
    groupId?: string;
    baseUrl?: string;
    supportUrl?: string;
    desktopUrl?: string;
    terminalUrl?: string;
    linkedAt?: Date;
    updatedAt?: Date;
}

export interface ModuleEntityOptions {
    id: string;
    nombre: string;
    proyecto: string;
    tipo: ModuleType;
    estado: boolean;
    identificador: string;
    ip?: string;
    mac?: string;
    ubicacion?: string;
    coordinates?: [number, number];
    descripcion?: string;
    deviceBinding?: ModuleDeviceBinding | null;
    deviceBindingRequests?: ModuleDeviceBindingRequest[];
    deviceConnectionAudit?: ModuleDeviceConnectionAudit | null;
    deviceRuntime?: ModuleDeviceRuntime | null;
    remoteSupport?: ModuleRemoteSupport | null;
    submodulos?: ModuleSubmodule[];
}

export type ModuleCreateValues = Omit<ModuleEntityOptions, "id">;

export type ModuleUpdateValues = Partial<ModuleCreateValues>;

export class ModuleEntity {
    public id: string;
    public nombre: string;
    public proyecto: string;
    public tipo: ModuleType;
    public estado: boolean;
    public identificador: string;
    public ip?: string;
    public mac?: string;
    public ubicacion?: string;
    public coordinates?: [number, number];
    public descripcion?: string;
    public deviceBinding?: ModuleDeviceBinding | null;
    public deviceBindingRequests: ModuleDeviceBindingRequest[];
    public deviceConnectionAudit?: ModuleDeviceConnectionAudit | null;
    public deviceRuntime?: ModuleDeviceRuntime | null;
    public remoteSupport?: ModuleRemoteSupport | null;
    public submodulos: ModuleSubmodule[];

    constructor(options: ModuleEntityOptions) {
        const {
            id,
            nombre,
            proyecto,
            tipo,
            estado,
            identificador,
            ip,
            mac,
            ubicacion,
            coordinates,
            descripcion,
            deviceBinding,
            deviceBindingRequests,
            deviceConnectionAudit,
            deviceRuntime,
            remoteSupport,
            submodulos,
        } = options;

        this.id = id;
        this.nombre = nombre;
        this.proyecto = proyecto;
        this.tipo = tipo;
        this.estado = estado;
        this.identificador = identificador;
        this.ip = ip;
        this.mac = mac;
        this.ubicacion = ubicacion;
        this.coordinates = coordinates;
        this.descripcion = descripcion;
        this.deviceBinding = deviceBinding ?? null;
        this.deviceBindingRequests = deviceBindingRequests ?? [];
        this.deviceConnectionAudit = deviceConnectionAudit ?? null;
        this.deviceRuntime = deviceRuntime ?? null;
        this.remoteSupport = remoteSupport ?? null;
        this.submodulos = submodulos ?? [];
    }

    get capabilities(): ModuleTypeCapabilities {
        return getModuleTypeCapabilities(this.tipo);
    }

    get requiresDeviceBinding(): boolean {
        return this.capabilities.requiresDeviceBinding;
    }

    get supportsRemoteSupport(): boolean {
        return this.capabilities.supportsRemoteSupport;
    }

    static fromObject(object: { [key: string]: unknown }): ModuleEntity {
        const {
            _id,
            id,
            nombre,
            proyecto,
            tipo,
            estado,
            identificador,
            ip,
            mac,
            ubicacion,
            coordinates,
            descripcion,
            deviceBinding,
            deviceBindingRequests,
            deviceConnectionAudit,
            deviceRuntime,
            remoteSupport,
            submodulos,
        } = object;

        const moduloId = id || (_id ? String(_id) : undefined);
        const parsedTipo = parseModuleType(tipo);

        if (!moduloId) throw CustomError.badRequest("Missing id");
        if (!nombre) throw CustomError.badRequest("Missing nombre");
        if (!proyecto) throw CustomError.badRequest("Missing proyecto");
        if (!parsedTipo) throw CustomError.badRequest("Invalid tipo");
        if (estado === undefined || estado === null) {
            throw CustomError.badRequest("Missing estado");
        }
        if (!identificador) throw CustomError.badRequest("Missing identificador");

        return new ModuleEntity({
            id: String(moduloId),
            nombre: String(nombre).trim(),
            proyecto: String(proyecto),
            tipo: parsedTipo,
            estado: Boolean(estado),
            identificador: String(identificador).trim(),
            ip: typeof ip === "string" ? ip.trim() || undefined : undefined,
            mac: typeof mac === "string" ? mac.trim() || undefined : undefined,
            ubicacion:
                typeof ubicacion === "string" ? ubicacion.trim() || undefined : undefined,
            coordinates: parseCoordinates(coordinates),
            descripcion: typeof descripcion === "string" ? descripcion : undefined,
            deviceBinding: parseDeviceBinding(deviceBinding),
            deviceBindingRequests: parseDeviceBindingRequests(deviceBindingRequests),
            deviceConnectionAudit: parseDeviceConnectionAudit(deviceConnectionAudit),
            deviceRuntime: parseDeviceRuntime(deviceRuntime),
            remoteSupport: parseRemoteSupport(remoteSupport),
            submodulos: parseSubmodules(submodulos),
        });
    }
}

function parseSubmodules(value: unknown): ModuleSubmodule[] {
    if (!Array.isArray(value)) return [];

    return value
        .map((item) => parseSubmodule(item))
        .filter((item): item is ModuleSubmodule => Boolean(item));
}

function parseSubmodule(value: unknown): ModuleSubmodule | null {
    if (!value || typeof value !== "object") return null;

    const source = value as Record<string, unknown>;
    const submoduloId = String(source.submoduloId ?? source.id ?? source._id ?? "").trim();
    const nombre = String(source.nombre ?? source.name ?? "").trim();
    const tipo = String(source.tipo ?? source.type ?? "OTHER").trim().toUpperCase();

    if (!submoduloId || !nombre) return null;

    return {
        submoduloId,
        nombre,
        tipo: MODULE_SUBMODULE_TYPES.includes(tipo as ModuleSubmoduleType)
            ? (tipo as ModuleSubmoduleType)
            : "OTHER",
        identificador: String(source.identificador ?? "").trim() || undefined,
        ip: String(source.ip ?? "").trim() || undefined,
        mac: String(source.mac ?? "").trim() || undefined,
        ubicacion: String(source.ubicacion ?? "").trim() || undefined,
        coordinates: parseCoordinates(source.coordinates),
        descripcion: String(source.descripcion ?? "").trim() || undefined,
        estado: source.estado === undefined ? true : Boolean(source.estado),
    };
}

function parseCoordinates(value: unknown): [number, number] | undefined {
    if (!Array.isArray(value) || value.length !== 2) return undefined;

    const longitude = Number(value[0]);
    const latitude = Number(value[1]);

    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
        return undefined;
    }

    return [longitude, latitude];
}

function parseDeviceBinding(value: unknown): ModuleDeviceBinding | null {
    if (!value || typeof value !== "object") {
        return null;
    }

    const binding = value as Record<string, unknown>;
    const fingerprint = String(binding.fingerprint ?? "").trim();

    if (!fingerprint) {
        return null;
    }

    return {
        fingerprint,
        cpuSerial: String(binding.cpuSerial ?? "").trim() || undefined,
        machineId: String(binding.machineId ?? "").trim() || undefined,
        primaryMac: String(binding.primaryMac ?? "").trim() || undefined,
        deviceSecretHash: String(binding.deviceSecretHash ?? "").trim() || undefined,
        deviceSecretIssuedAt:
            binding.deviceSecretIssuedAt === undefined ||
            binding.deviceSecretIssuedAt === null
                ? undefined
                : toDate(
                      binding.deviceSecretIssuedAt,
                      "deviceBinding.deviceSecretIssuedAt",
                  ),
        boundAt: toDate(binding.boundAt, "deviceBinding.boundAt"),
        lastSeenAt: toDate(binding.lastSeenAt, "deviceBinding.lastSeenAt"),
    };
}

function toDate(value: unknown, fieldName: string): Date {
    const date =
        value instanceof Date
            ? value
            : typeof value === "number"
              ? new Date(value)
              : new Date(String(value ?? ""));

    if (Number.isNaN(date.getTime())) {
        throw CustomError.badRequest(`Invalid ${fieldName}`);
    }

    return date;
}

function parseDeviceBindingRequests(
    value: unknown,
): ModuleDeviceBindingRequest[] {
    if (!Array.isArray(value)) {
        return [];
    }

    return value
        .map((item) => parseDeviceBindingRequest(item))
        .filter((item): item is ModuleDeviceBindingRequest => item !== null);
}

function parseDeviceBindingRequest(
    value: unknown,
): ModuleDeviceBindingRequest | null {
    if (!value || typeof value !== "object") {
        return null;
    }

    const request = value as Record<string, unknown>;
    const fingerprint = String(request.fingerprint ?? "").trim();
    const status = String(request.status ?? "").trim().toUpperCase();

    if (!fingerprint || !isValidRequestStatus(status)) {
        return null;
    }

    const resolvedAtValue = request.resolvedAt;

    return {
        fingerprint,
        cpuSerial: String(request.cpuSerial ?? "").trim() || undefined,
        machineId: String(request.machineId ?? "").trim() || undefined,
        primaryMac: String(request.primaryMac ?? "").trim() || undefined,
        ipAddress: String(request.ipAddress ?? "").trim() || undefined,
        locationLabel: String(request.locationLabel ?? "").trim() || undefined,
        status,
        requestedAt: toDate(request.requestedAt, "deviceBindingRequests.requestedAt"),
        resolvedAt:
            resolvedAtValue === undefined || resolvedAtValue === null
                ? undefined
                : toDate(resolvedAtValue, "deviceBindingRequests.resolvedAt"),
        notes: String(request.notes ?? "").trim() || undefined,
    };
}

function isValidRequestStatus(
    value: string,
): value is ModuleDeviceBindingRequestStatus {
    return value === "PENDING" || value === "APPROVED" || value === "REJECTED";
}

function parseDeviceConnectionAudit(
    value: unknown,
): ModuleDeviceConnectionAudit | null {
    if (!value || typeof value !== "object") {
        return null;
    }

    const audit = value as Record<string, unknown>;
    const status = String(audit.status ?? "").trim().toUpperCase();

    if (!isValidConnectionAuditStatus(status)) {
        return null;
    }

    return {
        fingerprint: String(audit.fingerprint ?? "").trim() || undefined,
        cpuSerial: String(audit.cpuSerial ?? "").trim() || undefined,
        machineId: String(audit.machineId ?? "").trim() || undefined,
        primaryMac: String(audit.primaryMac ?? "").trim() || undefined,
        ipAddress: String(audit.ipAddress ?? "").trim() || undefined,
        locationLabel: String(audit.locationLabel ?? "").trim() || undefined,
        socketId: String(audit.socketId ?? "").trim() || undefined,
        status,
        reason: String(audit.reason ?? "").trim() || undefined,
        attemptedAt: toDate(audit.attemptedAt, "deviceConnectionAudit.attemptedAt"),
    };
}

function parseDeviceRuntime(value: unknown): ModuleDeviceRuntime | null {
    if (!value || typeof value !== "object") {
        return null;
    }

    const runtime = value as Record<string, unknown>;
    const connectionStatus = String(runtime.connectionStatus ?? "")
        .trim()
        .toUpperCase();

    if (!isValidRuntimeConnectionStatus(connectionStatus)) {
        return null;
    }

    return {
        fingerprint: String(runtime.fingerprint ?? "").trim() || undefined,
        socketId: String(runtime.socketId ?? "").trim() || undefined,
        ipAddress: String(runtime.ipAddress ?? "").trim() || undefined,
        locationLabel: String(runtime.locationLabel ?? "").trim() || undefined,
        connectionStatus,
        isConnected: Boolean(runtime.isConnected),
        isAuthorized: Boolean(runtime.isAuthorized),
        connectedAt:
            runtime.connectedAt === undefined || runtime.connectedAt === null
                ? undefined
                : toDate(runtime.connectedAt, "deviceRuntime.connectedAt"),
        lastHeartbeatAt:
            runtime.lastHeartbeatAt === undefined || runtime.lastHeartbeatAt === null
                ? undefined
                : toDate(
                      runtime.lastHeartbeatAt,
                      "deviceRuntime.lastHeartbeatAt",
                  ),
        lastDisconnectAt:
            runtime.lastDisconnectAt === undefined || runtime.lastDisconnectAt === null
                ? undefined
                : toDate(
                      runtime.lastDisconnectAt,
                      "deviceRuntime.lastDisconnectAt",
                  ),
        message: String(runtime.message ?? "").trim() || undefined,
        releaseVersion: String(runtime.releaseVersion ?? "").trim() || undefined,
        releasePlatform: String(runtime.releasePlatform ?? "").trim() || undefined,
    };
}

function parseRemoteSupport(value: unknown): ModuleRemoteSupport | null {
    if (!value || typeof value !== "object") {
        return null;
    }

    const support = value as Record<string, unknown>;
    const provider = parseRemoteSupportProvider(support.provider);
    if (!provider) {
        return null;
    }

    return {
        provider,
        enabled: Boolean(support.enabled),
        deviceName: String(support.deviceName ?? "").trim() || undefined,
        deviceId: String(support.deviceId ?? "").trim() || undefined,
        groupId: String(support.groupId ?? "").trim() || undefined,
        baseUrl: String(support.baseUrl ?? "").trim() || undefined,
        supportUrl: String(support.supportUrl ?? "").trim() || undefined,
        desktopUrl: String(support.desktopUrl ?? "").trim() || undefined,
        terminalUrl: String(support.terminalUrl ?? "").trim() || undefined,
        linkedAt:
            support.linkedAt === undefined || support.linkedAt === null
                ? undefined
                : toDate(support.linkedAt, "remoteSupport.linkedAt"),
        updatedAt:
            support.updatedAt === undefined || support.updatedAt === null
                ? undefined
                : toDate(support.updatedAt, "remoteSupport.updatedAt"),
    };
}

function isValidConnectionAuditStatus(
    value: string,
): value is ModuleDeviceConnectionAuditStatus {
    return value === "APPROVED" || value === "PENDING" || value === "REJECTED";
}

function isValidRuntimeConnectionStatus(
    value: string,
): value is ModuleDeviceRuntimeConnectionStatus {
    return (
        value === "CONNECTED" ||
        value === "DISCONNECTED" ||
        value === "PENDING" ||
        value === "REJECTED" ||
        value === "MISMATCH"
    );
}

/** FINGER PRINT GENERATION
cpu_serial = _read_cpu_serial()
machine_id = _read_machine_id()
primary_mac = _read_primary_mac()

raw_identity = f"{cpu_serial}|{machine_id}|{primary_mac}"
fingerprint = hashlib.sha256(raw_identity.encode("utf-8")).hexdigest()
 */
