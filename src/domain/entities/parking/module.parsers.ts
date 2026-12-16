import { SUBMODULE_TYPES as MODULE_SUBMODULE_TYPES } from "@alunzadev/viggo-contracts";
import { CustomError } from "../../errors/custom.error";
import { parseRemoteSupportProvider } from "./remote-support.entity";
import type {
    ModuleSubmodule,
    ModuleSubmoduleType,
    ModuleDeviceBinding,
    ModuleDeviceBindingRequest,
    ModuleDeviceBindingRequestStatus,
    ModuleDeviceConnectionAudit,
    ModuleDeviceConnectionAuditStatus,
    ModuleDeviceRuntime,
    ModuleDeviceRuntimeConnectionStatus,
    ModuleRemoteSupport,
} from "./module.entity";

export function parseSubmodules(value: unknown): ModuleSubmodule[] {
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

export function parseCoordinates(value: unknown): [number, number] | undefined {
    if (!Array.isArray(value) || value.length !== 2) return undefined;

    const longitude = Number(value[0]);
    const latitude = Number(value[1]);

    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
        return undefined;
    }

    return [longitude, latitude];
}

export function parseDeviceBinding(value: unknown): ModuleDeviceBinding | null {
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

export function parseDeviceBindingRequests(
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

export function parseDeviceConnectionAudit(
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

export function parseDeviceRuntime(value: unknown): ModuleDeviceRuntime | null {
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

export function parseRemoteSupport(value: unknown): ModuleRemoteSupport | null {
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
