import { describe, expect, it } from "vitest";
import { OperativoSelfUpdater, type CommandOptions, type DesiredOperativoRelease, type UpdateResult, type UpdateStatusResponse, type UpdaterClock, type UpdaterCommandRunner, type UpdaterFiles, type UpdaterHttp } from "../../src/updater/self-updater";

const OLD_DIGEST = `sha256:${"a".repeat(64)}`;
const NEW_DIGEST = `sha256:${"b".repeat(64)}`;
const IMAGE = "ghcr.io/alunzadev/viggo-operativo";
const desired: DesiredOperativoRelease = { version: "1.2.0", image: IMAGE, digest: NEW_DIGEST, platform: "linux/amd64", channel: "general" };

class MemoryFiles implements UpdaterFiles {
  values = new Map<string, string>([["/deploy/.env", `VIGGO_OPERATIVO_IMAGE=${IMAGE}@${OLD_DIGEST}\nOTHER=value\n`]]);
  readText(path: string) { return Promise.resolve(this.values.get(path) ?? null); }
  writeAtomic(path: string, contents: string) { this.values.set(path, contents); return Promise.resolve(); }
  remove(path: string) { this.values.delete(path); return Promise.resolve(); }
  ensureDir() { return Promise.resolve(); }
}

class FakeClock implements UpdaterClock {
  value = 1_700_000_000_000;
  now = () => this.value;
  sleep = async (milliseconds: number) => { this.value += milliseconds; };
}

class FakeRunner implements UpdaterCommandRunner {
  calls: Array<{ args: string[]; options: CommandOptions }> = [];
  backupOk = true;
  pullOk = true;
  run = async (args: string[], options: CommandOptions) => {
    this.calls.push({ args, options });
    if (args.some((arg) => arg.includes("pg_dump"))) return { ok: this.backupOk, output: this.backupOk ? "" : "backup error" };
    if (args[1] === "pull") return { ok: this.pullOk, output: this.pullOk ? "" : "manifest unknown" };
    return { ok: true, output: "" };
  };
}

class FakeHttp implements UpdaterHttp {
  currentVersion = "1.1.0";
  desired: DesiredOperativoRelease | null = { ...desired };
  canUpdate = true;
  becomeHealthy = true;
  posts: UpdateResult[] = [];
  statusCalls = 0;
  async getStatus(): Promise<UpdateStatusResponse> {
    this.statusCalls += 1;
    if (this.becomeHealthy && this.statusCalls > 1) this.currentVersion = desired.version;
    return { currentVersion: this.currentVersion, desired: this.desired, canUpdate: this.canUpdate, blockedBy: [] };
  }
  async postResult(result: UpdateResult) { this.posts.push(result); return true; }
}

const setup = () => {
  const files = new MemoryFiles();
  const command = new FakeRunner();
  const clock = new FakeClock();
  const http = new FakeHttp();
  const updater = new OperativoSelfUpdater({
    deployMount: "/deploy", hostDeployDir: "/opt/viggo", files, command, clock, http,
    createId: () => "update-1", pollMs: 5_000, healthTimeoutMs: 300_000,
  });
  return { updater, files, command, clock, http };
};

const result = (files: MemoryFiles) => JSON.parse(files.values.get("/deploy/update-result.json") ?? "null") as UpdateResult;

describe("OperativoSelfUpdater", () => {
  it("backs up, pulls and updates when the new version answers", async () => {
    const { updater, files, command } = setup();
    await updater.tick();
    expect(command.calls[0].args.at(-1)).toBe('pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom');
    expect(command.calls[0].options.stdoutPath).toContain("pre-update-1.1.0-a-1.2.0");
    expect(command.calls[1].args).toEqual(["docker", "pull", `${IMAGE}@${NEW_DIGEST}`]);
    expect(command.calls[2].args.slice(-3)).toEqual(["up", "-d", "operativo"]);
    expect(files.values.get("/deploy/.env")).toContain(`VIGGO_OPERATIVO_IMAGE=${IMAGE}@${NEW_DIGEST}`);
    expect(result(files).status).toBe("updated");
  });

  it("rolls back and permanently blocks a digest that does not answer in 300 seconds", async () => {
    const { updater, files, command, http } = setup();
    http.becomeHealthy = false;
    await updater.tick();
    expect(files.values.get("/deploy/.env")).toContain(`VIGGO_OPERATIVO_IMAGE=${IMAGE}@${OLD_DIGEST}`);
    expect(command.calls.filter((call) => call.args.at(-1) === "operativo")).toHaveLength(2);
    expect(result(files)).toMatchObject({ status: "rolled_back", reason: expect.stringContaining("300 s") });
    const state = JSON.parse(files.values.get("/deploy/update-state.json")!);
    expect(state.failedDigests[NEW_DIGEST].permanent).toBe(true);
  });

  it("does not change .env on pull failure and retries after ten minutes", async () => {
    const { updater, files, command, clock, http } = setup();
    command.pullOk = false;
    http.becomeHealthy = false;
    await updater.tick();
    expect(files.values.get("/deploy/.env")).toContain(OLD_DIGEST);
    expect(result(files).status).toBe("failed");
    http.statusCalls = 0;
    await updater.tick();
    expect(command.calls.filter((call) => call.args[1] === "pull")).toHaveLength(1);
    clock.value += 600_001;
    command.pullOk = true;
    http.statusCalls = 0;
    await updater.tick();
    expect(command.calls.filter((call) => call.args[1] === "pull")).toHaveLength(2);
  });

  it("stops before restarting when a cash payment starts during the download", async () => {
    const { updater, files, command, http } = setup();
    const original = http.getStatus.bind(http);
    http.getStatus = async () => {
      const status = await original();
      return http.statusCalls > 1 ? { ...status, canUpdate: false } : status;
    };
    await updater.tick();
    expect(command.calls.filter((call) => call.args.at(-1) === "operativo")).toHaveLength(0);
    expect(files.values.get("/deploy/.env")).toContain(OLD_DIGEST);
  });

  it("waits ten minutes before retrying after a failed backup", async () => {
    const { updater, command, clock, http } = setup();
    http.becomeHealthy = false;
    command.backupOk = false;
    await updater.tick();
    await updater.tick();
    expect(command.calls).toHaveLength(1);
    clock.value += 600_001;
    await updater.tick();
    expect(command.calls).toHaveLength(2);
  });

  it("does not update when the database backup fails", async () => {
    const { updater, files, command } = setup();
    command.backupOk = false;
    await updater.tick();
    expect(command.calls).toHaveLength(1);
    expect(files.values.get("/deploy/.env")).toContain(OLD_DIGEST);
    expect(result(files).status).toBe("failed");
  });

  it.each([
    ["cannot update", (http: FakeHttp) => { http.canUpdate = false; }],
    ["another repository", (http: FakeHttp) => { http.desired = { ...desired, image: "ghcr.io/other/operativo" }; }],
    ["invalid digest", (http: FakeHttp) => { http.desired = { ...desired, digest: "sha256:short" }; }],
    ["same version", (http: FakeHttp) => { http.currentVersion = desired.version; }],
  ])("does nothing for %s", async (_name, configure) => {
    const { updater, command, http } = setup();
    configure(http);
    await updater.tick();
    expect(command.calls).toEqual([]);
  });

  it("allows only one update at a time", async () => {
    const files = new MemoryFiles();
    const command = new FakeRunner();
    const clock = new FakeClock();
    let release!: () => void;
    const waiting = new Promise<void>((resolve) => { release = resolve; });
    let markStarted!: () => void;
    const started = new Promise<void>((resolve) => { markStarted = resolve; });
    let calls = 0;
    const http: UpdaterHttp = {
      getStatus: async () => { calls += 1; markStarted(); await waiting; return { currentVersion: desired.version, desired, canUpdate: true, blockedBy: [] }; },
      postResult: async () => true,
    };
    const updater = new OperativoSelfUpdater({ deployMount: "/deploy", hostDeployDir: "/opt/viggo", files, command, clock, http });
    const first = updater.tick();
    await started;
    await updater.tick();
    expect(calls).toBe(1);
    release();
    await first;
  });
});
