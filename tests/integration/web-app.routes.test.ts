import express from "express";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { registerErrorMiddlewares } from "../../src/presentation/middlewares/error-handler.middleware";
import { registerWebApp } from "../../src/presentation/middlewares/web-app.middleware";

let webDist = "";
let publicDir = "";
let server: Server;
let baseUrl = "";

describe("web app serving", () => {
  beforeAll(async () => {
    webDist = await mkdtemp(path.join(os.tmpdir(), "viggo-web-"));
    await writeFile(path.join(webDist, "index.html"), "<!doctype html><title>Viggo SPA</title>");
    await writeFile(path.join(webDist, "asset.txt"), "asset-content");
    publicDir = await mkdtemp(path.join(os.tmpdir(), "viggo-public-"));
    await writeFile(path.join(publicDir, "index.html"), "<!doctype html><title>cobroCaja</title>");
    await writeFile(path.join(publicDir, "upload.txt"), "upload-content");

    const app = express();
    const registerSpaFallback = registerWebApp(app, webDist);
    app.use(express.static(publicDir));
    app.get("/api/ping", (_req, res) => res.json({ status: "ok" }));
    registerSpaFallback();
    registerErrorMiddlewares(app);
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    await rm(webDist, { recursive: true, force: true });
    await rm(publicDir, { recursive: true, force: true });
  });

  it("serves the SPA index for client-side routes", async () => {
    const response = await fetch(`${baseUrl}/tickets`);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("Viggo SPA");
  });

  it("serves the web index at the root before the API public folder", async () => {
    const response = await fetch(`${baseUrl}/`);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("Viggo SPA");
  });

  it("still serves files from the API public folder", async () => {
    const response = await fetch(`${baseUrl}/upload.txt`);
    expect(await response.text()).toBe("upload-content");
  });

  it("serves an existing web asset", async () => {
    const response = await fetch(`${baseUrl}/asset.txt`);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("asset-content");
  });

  it("preserves the API JSON 404", async () => {
    const response = await fetch(`${baseUrl}/api/no-existe`);
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: "NOT_FOUND", statusCode: 404 });
  });
});
