import { SUBMODULE_TYPES } from "@alunzadev/viggo-contracts";
import { CustomError } from "../../errors/custom.error";
import type { RemoteSupportProvider } from "./remote-support.entity";
import { ModuleType, parseModuleType } from "./module-type.entity";
import {
    getModuleTypeCapabilities,
    ModuleTypeCapabilities,
} from "./module-type-capabilities.entity";
import {
    parseCoordinates,
    parseDeviceBinding,
    parseDeviceBindingRequests,
    parseDeviceConnectionAudit,
    parseDeviceRuntime,
    parseRemoteSupport,
    parseSubmodules,
} from "./module.parsers";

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
