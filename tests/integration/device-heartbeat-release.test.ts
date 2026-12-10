import { randomUUID } from "node:crypto";
import type { Socket } from "socket.io";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { InstallationIdentityService } from "../../src/application/services/installation/installation-identity.service";
import type { LocalInstallationService } from "../../src/application/services/installation/local-installation.service";
import { PostgresDatabase } from "../../src/data/postgres";
import { buildModuleService } from "../../src/presentation/dependencies/parking.dependencies";
import { DeviceSessionRegistry } from "../../src/presentation/sockets/device-session-registry";
import { DeviceSocketRegistrationService } from "../../src/presentation/sockets/device-socket-registration.service";
import type { OpenBarrierResponse } from "../../src/presentation/sockets/device-socket.types";

// LOCAL-OPERATIVA#25: the heartbeat answer tells the device what to run and records how its update ended.
const db = () => PostgresDatabase.client;
const tag = randomUUID().slice(0, 8);
const proyectoId = randomUUID();
const moduloId = randomUUID();
const FINGERPRINT = `fp-${tag}`;
const DIGEST = `sha256:${"b".repeat(64)}`;
const desired = { version: "1.0.1", image: "cejadali/viggo-expendedora", digest: DIGEST, platform: "linux/arm64" as const, channel: "general" as const };

const service = new DeviceSocketRegistrationService(
  buildModuleService(),
  new DeviceSessionRegistry(),
  async () => moduloId,
  () => "192.168.200.142",
  (fingerprint) => String(fingerprint ?? "").trim(),
  { forExpendedora: (platform) => (platform === "linux/arm64" ? desired : null) },
);

const socket = { id: `s-${tag}`, data: { moduloId, deviceFingerprint: FINGERPRINT } } as unknown as Socket;

const heartbeat = (extra: Record<string, unknown>) =>
  new Promise<OpenBarrierResponse>((resolve) => {
    void service.handleDeviceHeartbeat(
      socket,
      { moduleToken: "token", moduleId: moduloId, deviceFingerprint: FINGERPRINT, deviceIdentity: {}, ...extra },
      resolve,
    );
  });

const updateLogs = () => db().operationalLog.findMany({ where: { moduloId, type: { startsWith: "device_update_" } } });

describe("device heartbeat with releases (Postgres)", () => {
  beforeAll(async () => {
    await PostgresDatabase.connect({ databaseUrl: process.env.DATABASE_URL!, poolMax: 2 });
    const installation = { installationId: process.env.INSTALLATION_ID };
    InstallationIdentityService.configure(
      { findDefault: async () => installation, upsertRequest: async () => installation } as unknown as LocalInstallationService,
      {} as never,
      {} as never,
    );
    await db().proyecto.create({ data: { id: proyectoId, nombre: "Plaza OTA", coordinates: [0, 0], ciudad: "GDL", identificador: `OTA-${tag}` } });
    await db().modulo.create({ data: { id: moduloId, proyectoId, nombre: "Entrada OTA", tipo: "ENTRADA", estado: true, identificador: `OTA-E-${tag}` } });
    await db().moduloDeviceBinding.create({ data: { moduloId, fingerprint: FINGERPRINT, boundAt: new Date(), lastSeenAt: new Date() } });
  });

  afterAll(async () => {
    await db().operationalLog.deleteMany({ where: { moduloId } });
    await db().modulo.deleteMany({ where: { proyectoId } });
    await db().proyecto.delete({ where: { id: proyectoId } });
    await PostgresDatabase.disconnect();
  });

  it("answers with the version for the device's platform", async () => {
    const answer = await heartbeat({ release: { version: "1.0.0", platform: "linux/arm64" } });
    expect(answer).toEqual({ ok: true, desiredRelease: desired });
  });

  it("answers null when the device does not report a usable release", async () => {
    expect(await heartbeat({})).toEqual({ ok: true, desiredRelease: null });
    expect(await heartbeat({ release: { version: "1.0.0", platform: "linux/amd64" } })).toEqual({ ok: true, desiredRelease: null });
  });

  it("records an update result once and acknowledges it every time", async () => {
    const updateResult = { id: `u-${tag}`, status: "rolled_back", from: "1.0.0", to: "1.0.1", reason: "No volvio el heartbeat" };
    const release = { version: "1.0.0", platform: "linux/arm64" };

    expect((await heartbeat({ release, updateResult })).updateResultAck).toBe(`u-${tag}`);
    expect((await heartbeat({ release, updateResult })).updateResultAck).toBe(`u-${tag}`);

    const logs = await updateLogs();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ type: "device_update_rolled_back", severity: "warning" });
    expect(logs[0].message).toContain("regreso a la version anterior");
  });
});
