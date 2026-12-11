import express from "express";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DeviceBindingUpdatedPayload } from "../../src/domain/ports/parking/device-gateway";
import { PostgresDatabase } from "../../src/data/postgres";
import { buildModuleService } from "../../src/presentation/dependencies/parking.dependencies";
import { SyncController } from "../../src/presentation/routes/sync/sync.controller";
import type { SyncService } from "../../src/application/services/sync/sync.service";

const db = () => PostgresDatabase.client;
const projectId = randomUUID();
const moduleIds = { approved: randomUUID(), rejected: randomUUID() };
const fingerprints = { approved: `approved-${randomUUID()}`, rejected: `rejected-${randomUUID()}` };
const published: DeviceBindingUpdatedPayload[] = [];
let server: Server;
let baseUrl = "";

describe("sync device binding routes", () => {
  beforeAll(async () => {
    await PostgresDatabase.connect({ databaseUrl: process.env.DATABASE_URL!, poolMax: 3 });
    await db().proyecto.create({
      data: { id: projectId, nombre: "Sync bindings", coordinates: [0, 0], ciudad: "GDL", identificador: projectId },
    });
    for (const [resolution, moduleId] of Object.entries(moduleIds)) {
      const fingerprint = fingerprints[resolution as keyof typeof fingerprints];
      await db().modulo.create({
        data: {
          id: moduleId,
          proyectoId: projectId,
          nombre: resolution,
          tipo: "ENTRADA",
          identificador: `${projectId}-${resolution}`,
          bindingRequests: {
            create: { fingerprint, status: "PENDING", requestedAt: new Date() },
          },
        },
      });
    }

    const moduleService = buildModuleService(false, {
      publish: async (payload) => { published.push(payload); },
    });
    const controller = new SyncController({} as SyncService, moduleService);
    const app = express();
    app.use(express.json());
    app.patch("/api/sync/modules/:id/device-binding/approve", controller.approveDeviceBinding);
    app.patch("/api/sync/modules/:id/device-binding/reject", controller.rejectDeviceBinding);
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    await db().modulo.deleteMany({ where: { proyectoId: projectId } });
    await db().proyecto.delete({ where: { id: projectId } });
    await PostgresDatabase.disconnect();
  });

  it.each([
    ["approve", moduleIds.approved, fingerprints.approved, "APPROVED"],
    ["reject", moduleIds.rejected, fingerprints.rejected, "REJECTED"],
  ] as const)("publishes deviceBindingUpdated when sync calls %s", async (action, moduleId, fingerprint, status) => {
    const response = await fetch(`${baseUrl}/api/sync/modules/${moduleId}/device-binding/${action}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fingerprint, resolvedByUserName: "Admin Test" }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ modulo: { id: moduleId } });
    expect(published).toContainEqual(expect.objectContaining({ moduleId, fingerprint, status }));
  });
});
