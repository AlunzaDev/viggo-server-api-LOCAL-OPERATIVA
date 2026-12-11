import { afterEach, describe, expect, it } from "vitest";
import { InstallationIdentityService } from "../../src/application/services/installation/installation-identity.service";
import type { LocalInstallationService } from "../../src/application/services/installation/local-installation.service";
import { DesiredReleaseService, parseDesiredRelease } from "../../src/application/services/release/desired-release.service";
import { describeUpdateResult, parseUpdateResult } from "../../src/application/services/release/update-result";
import type { AdminHttpClient } from "../../src/domain/ports/admin/admin-http-client";

const DIGEST = `sha256:${"a".repeat(64)}`;
const arm = { version: "1.0.1", image: "cejadali/viggo-expendedora", digest: DIGEST, platform: "linux/arm64", channel: "general" };
const operativo = { version: "1.2.0", image: "cejadali/viggo-operativo", digest: DIGEST, platform: "linux/amd64", channel: "pilot" };

const linked = (linkedInstallation: boolean) => {
  const installation = linkedInstallation
    ? { status: "linked", proyectoId: "p1", encryptedSyncToken: "cifrado", installationId: "viggo-test-local-001" }
    : null;
  InstallationIdentityService.configure(
    { findDefault: async () => installation, upsertRequest: async () => installation } as unknown as LocalInstallationService,
    {} as AdminHttpClient,
    { encrypt: (value: string) => value, decrypt: () => "token-de-sync" },
  );
};

const cloud = (status: number, body: unknown) => {
  const calls: Array<{ url: string; headers: Record<string, string> }> = [];
  const http = {
    request: async (url: string, init: { headers?: Record<string, string> }) => {
      calls.push({ url, headers: init.headers ?? {} });
      return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    },
  } as unknown as AdminHttpClient;
  return { http, calls };
};

describe("parseDesiredRelease", () => {
  it("accepts a complete package for the platform asked", () => {
    expect(parseDesiredRelease(arm, "linux/arm64")).toEqual(arm);
  });

  it.each([
    [null],
    [{ ...arm, platform: "linux/amd64" }],
    [{ ...arm, digest: "sha256:corto" }],
    [{ ...arm, version: "latest" }],
    [{ ...arm, channel: "beta" }],
  ])("ignores %j", (value) => {
    expect(parseDesiredRelease(value, "linux/arm64")).toBeNull();
  });
});

describe("DesiredReleaseService", () => {
  afterEach(() => linked(false));

  it("asks ADMIN with the installation credentials and answers per platform", async () => {
    linked(true);
    const { http, calls } = cloud(200, { operativo, expendedora: { "linux/arm64": arm, "linux/amd64": null } });
    const service = new DesiredReleaseService(http);

    expect(await service.refresh()).toBe(true);
    expect(calls[0].url).toBe("http://cloud.test/api/sync/releases");
    expect(calls[0].headers.Authorization).toBe("Bearer token-de-sync");
    expect(service.forExpendedora("linux/arm64")).toEqual(arm);
    expect(service.forExpendedora("linux/amd64")).toBeNull();
    expect(service.forExpendedora("windows/amd64")).toBeNull();
    expect(service.forOperativo()).toEqual(operativo);
  });

  it("ignores an operativo package for a platform other than linux/amd64", async () => {
    linked(true);
    const service = new DesiredReleaseService(cloud(200, { operativo: { ...operativo, platform: "linux/arm64" } }).http);
    await service.refresh();
    expect(service.forOperativo()).toBeNull();
  });

  it("keeps the last good answer when ADMIN fails", async () => {
    linked(true);
    const service = new DesiredReleaseService(cloud(200, { expendedora: { "linux/arm64": arm } }).http);
    await service.refresh();
    (service as unknown as { adminHttp: AdminHttpClient }).adminHttp = cloud(503, {}).http;

    expect(await service.refresh()).toBe(false);
    expect(service.forExpendedora("linux/arm64")).toEqual(arm);
  });

  it("does not call the cloud while the installation is not linked", async () => {
    linked(false);
    const { http, calls } = cloud(200, {});
    expect(await new DesiredReleaseService(http).refresh()).toBe(false);
    expect(calls).toHaveLength(0);
  });
});

describe("parseUpdateResult", () => {
  it("reads a result and describes it in plain words", () => {
    const result = parseUpdateResult({ id: "u1", status: "rolled_back", from: "1.0.0", to: "1.0.1", reason: "No volvio el heartbeat en 5 minutos" });
    expect(result).toEqual({ id: "u1", status: "rolled_back", from: "1.0.0", to: "1.0.1", reason: "No volvio el heartbeat en 5 minutos" });
    expect(describeUpdateResult(result!)).toBe(
      "El equipo regreso a la version anterior (1.0.0 a 1.0.1): No volvio el heartbeat en 5 minutos",
    );
  });

  it.each([[null], [{ id: "", status: "updated" }], [{ id: "u1", status: "done" }]])("ignores %j", (value) => {
    expect(parseUpdateResult(value)).toBeNull();
  });
});
