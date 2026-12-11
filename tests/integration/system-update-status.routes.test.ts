import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { UpdateStatusService } from "../../src/application/services/release/update-status.service";
import { requireLocalNetwork } from "../../src/presentation/middlewares/local-network.middleware";
import { SystemController } from "../../src/presentation/routes/system/system.controller";
import { UpdateResultService } from "../../src/application/services/release/update-result.service";
import type { OperationalLogsService } from "../../src/application/services/operational-logs/operational-logs.service";

let server: Server;
let baseUrl = "";
const loggedIds = new Set<string>();
const loggedEvents: Array<Record<string, unknown>> = [];

describe("GET /api/system/update-status", () => {
  beforeAll(async () => {
    const updates = {
      getStatus: async () => ({ currentVersion: "1.1.0", desired: null, canUpdate: true, blockedBy: [] }),
    } as unknown as UpdateStatusService;
    const logs = {
      hasEvent: async (_type: string, _key: string, id: string) => loggedIds.has(id),
      logEvent: async (event: Record<string, unknown>) => {
        loggedIds.add(String((event.metadata as { updateResultId: string }).updateResultId));
        loggedEvents.push(event);
      },
    } as unknown as OperationalLogsService;
    const controller = new SystemController(updates, new UpdateResultService(logs));
    const app = express();
    app.set("trust proxy", true);
    app.use(express.json());
    app.get("/api/system/update-status", requireLocalNetwork, controller.updateStatus);
    app.post("/api/system/update-result", requireLocalNetwork, controller.updateResult);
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

  it("registers an update result only once", async () => {
    const body = { id: "result-1", status: "updated", from: "1.1.0", to: "1.2.0", reason: "" };
    const post = () => fetch(baseUrl + "/api/system/update-result", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    expect(await (await post()).json()).toEqual({ registered: true, duplicate: false });
    expect(await (await post()).json()).toEqual({ registered: true, duplicate: true });
    expect(loggedEvents).toHaveLength(1);
    expect(loggedEvents[0]).toMatchObject({ type: "operativo_update_updated", message: "El equipo se actualizo de 1.1.0 a 1.2.0." });
  });

  it("rejects an invalid update result", async () => {
    const response = await fetch(baseUrl + "/api/system/update-result", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "updated" }),
    });
    expect(response.status).toBe(400);
  });

  it("rejects a non-local update result", async () => {
    const response = await fetch(baseUrl + "/api/system/update-result", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.10" },
      body: JSON.stringify({ id: "external", status: "failed", from: "1", to: "2", reason: "x" }),
    });
    expect(response.status).toBe(403);
  });
});
