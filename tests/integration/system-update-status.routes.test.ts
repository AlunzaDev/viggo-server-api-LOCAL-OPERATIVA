import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { UpdateStatusService } from "../../src/application/services/release/update-status.service";
import { requireLocalNetwork } from "../../src/presentation/middlewares/local-network.middleware";
import { SystemController } from "../../src/presentation/routes/system/system.controller";

let server: Server;
let baseUrl = "";

describe("GET /api/system/update-status", () => {
  beforeAll(async () => {
    const updates = {
      getStatus: async () => ({ currentVersion: "1.1.0", desired: null, canUpdate: true, blockedBy: [] }),
    } as unknown as UpdateStatusService;
    const controller = new SystemController(updates);
    const app = express();
    app.set("trust proxy", true);
    app.get("/api/system/update-status", requireLocalNetwork, controller.updateStatus);
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it("returns the update status to a local caller", async () => {
    const response = await fetch(baseUrl + "/api/system/update-status");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ currentVersion: "1.1.0", desired: null, canUpdate: true, blockedBy: [] });
  });

  it("rejects a caller outside the local networks", async () => {
    const response = await fetch(baseUrl + "/api/system/update-status", {
      headers: { "X-Forwarded-For": "203.0.113.10" },
    });
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "FORBIDDEN", statusCode: 403 });
  });
});
