import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PostgresDatabase } from "../../src/data/postgres";
import { HeartbeatSnapshotService } from "../../src/application/services/heartbeat/heartbeat-snapshot.service";
import { InstallationIdentityService } from "../../src/application/services/installation/installation-identity.service";
import type { LocalInstallationService } from "../../src/application/services/installation/local-installation.service";
import { buildDeviceRuntimePayload } from "../../src/application/services/parking/module-device-binding.helpers";
import { reportedRelease } from "../../src/application/services/release/reported-release";
import { ModulePostgresDatasource } from "../../src/infrastructure/datasources/parking/module.datasource.postgres";
import { ProjectPostgresDatasource } from "../../src/infrastructure/datasources/parking/project.datasource.postgres";
import { ModuleRepositoryImpl } from "../../src/infrastructure/repositories/parking/module.repository.impl";
import { ProjectRepositoryImpl } from "../../src/infrastructure/repositories/parking/project.repository.impl";

// expendedora-viggo#1: each device's version is kept and reaches ADMIN in the heartbeat snapshot.
const modulos = new ModulePostgresDatasource();
const proyectos = new ProjectPostgresDatasource();
const tag = randomUUID().slice(0, 8);
let proyectoId = "";
let moduloId = "";

const runtime = (release: unknown) =>
  buildDeviceRuntimePayload({
    fingerprint: "fp-release",
    connectionStatus: "CONNECTED",
    isConnected: true,
    isAuthorized: true,
    lastHeartbeatAt: new Date(),
    release: reportedRelease(release),
  });

const snapshotService = (release: { version: string; platform: "linux/amd64" } | null) =>
  new HeartbeatSnapshotService(
    new ModuleRepositoryImpl(modulos),
    new ProjectRepositoryImpl(proyectos),
    {} as never,
    {} as never,
    release,
  );

describe("device release (Postgres)", () => {
  beforeAll(async () => {
    await PostgresDatabase.connect({ databaseUrl: process.env.DATABASE_URL!, poolMax: 2 });
    const installation = { installationId: process.env.INSTALLATION_ID };
    InstallationIdentityService.configure(
      { findDefault: async () => installation, upsertRequest: async () => installation } as unknown as LocalInstallationService,
      {} as never,
      {} as never,
    );
    const proyecto = await proyectos.create({
      nombre: "Plaza versiones",
      coordinates: [0, 0],
      ciudad: "GDL",
      identificador: `R-${tag}`,
      estado: true,
    });
    proyectoId = proyecto.id;
    const modulo = await modulos.create({
      nombre: "Entrada",
      proyecto: proyectoId,
      tipo: "ENTRADA",
      estado: true,
      identificador: `RE-${tag}`,
    });
    moduloId = modulo.id;
  });

  afterAll(async () => {
    const db = PostgresDatabase.client;
    await db.modulo.deleteMany({ where: { proyectoId } });
    await db.proyecto.delete({ where: { id: proyectoId } });
    await PostgresDatabase.disconnect();
  });

  it("stores the reported version and keeps it when a later update does not send one", async () => {
    const reported = await modulos.update(moduloId, { deviceRuntime: runtime({ version: "1.2.0", platform: "linux/arm64" }) });
    expect(reported?.deviceRuntime).toMatchObject({ releaseVersion: "1.2.0", releasePlatform: "linux/arm64" });

    const disconnected = await modulos.update(moduloId, { deviceRuntime: runtime(undefined) });
    expect(disconnected?.deviceRuntime).toMatchObject({ releaseVersion: "1.2.0", releasePlatform: "linux/arm64" });

    const malformed = await modulos.update(moduloId, { deviceRuntime: runtime({ version: "latest", platform: "linux/arm64" }) });
    expect(malformed?.deviceRuntime?.releaseVersion).toBe("1.2.0");

    const updated = await modulos.update(moduloId, { deviceRuntime: runtime({ version: "1.3.0", platform: "linux/arm64" }) });
    expect(updated?.deviceRuntime?.releaseVersion).toBe("1.3.0");
  });

  it("sends OPERATIVO's version and each module's version in the snapshot", async () => {
    const { snapshot } = await snapshotService({ version: "1.1.0", platform: "linux/amd64" }).buildSnapshot(proyectoId);
    expect(snapshot.metadata.release).toEqual({ version: "1.1.0", platform: "linux/amd64" });
    expect(snapshot.modules.find((modulo) => modulo.id === moduloId)?.release).toEqual({ version: "1.3.0", platform: "linux/arm64" });

    const { snapshot: withoutRelease } = await snapshotService(null).buildSnapshot(proyectoId);
    expect(withoutRelease.metadata).not.toHaveProperty("release");
  });
});
