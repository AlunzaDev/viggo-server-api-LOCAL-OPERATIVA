import path from "node:path";

const DIGEST_PATTERN = /^sha256:[0-9a-f]{64}$/;
const IMAGE_VARIABLE = "VIGGO_OPERATIVO_IMAGE";
const FAILED_RETRY_MS = 10 * 60 * 1000;

export interface CommandResult { ok: boolean; output: string }
export interface CommandOptions { cwd: string; timeoutMs: number; stdoutPath?: string }
export interface UpdaterCommandRunner { run(args: string[], options: CommandOptions): Promise<CommandResult> }
export interface UpdaterFiles {
  readText(filePath: string): Promise<string | null>;
  writeAtomic(filePath: string, contents: string): Promise<void>;
  remove(filePath: string): Promise<void>;
  ensureDir(directory: string): Promise<void>;
}
export interface UpdaterHttp {
  getStatus(): Promise<UpdateStatusResponse>;
  postResult(result: UpdateResult): Promise<boolean>;
}
export interface UpdaterClock { now(): number; sleep(milliseconds: number): Promise<void> }

export interface DesiredOperativoRelease {
  version: string;
  image: string;
  digest: string;
  platform: "linux/amd64";
  channel: "general" | "pilot";
}
export interface UpdateStatusResponse {
  currentVersion: string;
  desired: DesiredOperativoRelease | null;
  canUpdate: boolean;
  blockedBy: string[];
}
export interface UpdateResult {
  id: string;
  status: "updated" | "rolled_back" | "failed";
  from: string;
  to: string;
  reason: string;
}

type FailedDigest = { at: number; permanent: boolean };
type UpdateState = { failedDigests: Record<string, FailedDigest> };

export interface SelfUpdaterOptions {
  deployMount: string;
  hostDeployDir: string;
  composeFile?: string;
  command: UpdaterCommandRunner;
  files: UpdaterFiles;
  http: UpdaterHttp;
  clock: UpdaterClock;
  createId?: () => string;
  healthTimeoutMs?: number;
  pollMs?: number;
}

export const imageRepository = (reference: string): string => {
  const value = reference.trim();
  if (value.includes("@")) return value.split("@", 1)[0];
  const last = value.split("/").at(-1) ?? "";
  return last.includes(":") ? value.slice(0, value.lastIndexOf(":")) : value;
};

export class OperativoSelfUpdater {
  private readonly envPath: string;
  private readonly statePath: string;
  private readonly resultPath: string;
  private readonly composePath: string;
  private readonly healthTimeoutMs: number;
  private readonly pollMs: number;
  private busy = false;

  constructor(private readonly options: SelfUpdaterOptions) {
    this.envPath = path.posix.join(options.deployMount, ".env");
    this.statePath = path.posix.join(options.deployMount, "update-state.json");
    this.resultPath = path.posix.join(options.deployMount, "update-result.json");
    this.composePath = path.posix.join(options.deployMount, options.composeFile ?? "docker-compose.operativo.yml");
    this.healthTimeoutMs = options.healthTimeoutMs ?? 300_000;
    this.pollMs = options.pollMs ?? 5_000;
  }

  async tick(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      if (!(await this.reportPendingResult())) return;
      const status = await this.options.http.getStatus();
      const desired = status.desired;
      if (!desired || desired.version === status.currentVersion || !status.canUpdate) return;
      if (!DIGEST_PATTERN.test(desired.digest)) return;
      const currentImage = await this.readEnvImage();
      if (!currentImage || imageRepository(currentImage) !== desired.image) return;
      if (await this.isBlocked(desired.digest)) return;
      await this.applyUpdate(status.currentVersion, desired, currentImage);
    } finally {
      this.busy = false;
    }
  }

  private async applyUpdate(from: string, desired: DesiredOperativoRelease, previousImage: string) {
    const target = `${desired.image}@${desired.digest}`;
    const job = { id: this.options.createId?.() ?? crypto.randomUUID(), from, to: desired.version };
    const backup = await this.backupDatabase(from, desired.version);
    if (!backup.ok) {
      await this.rememberFailure(desired.digest, false);
      await this.finish(job, "failed", `No se pudo respaldar la base de datos: ${backup.output}`);
      return;
    }

    const pulled = await this.options.command.run(["docker", "pull", target], {
      cwd: this.options.deployMount,
      timeoutMs: 1_800_000,
    });
    if (!pulled.ok) {
      await this.rememberFailure(desired.digest, false);
      await this.finish(job, "failed", `No se pudo descargar la imagen: ${pulled.output}`);
      return;
    }

    const latest = await this.options.http.getStatus().catch(() => null);
    if (!latest?.canUpdate) return;

    await this.writeEnvImage(target);
    const started = await this.composeUp();
    if (started.ok && await this.waitForVersion(desired.version)) {
      await this.finish(job, "updated", "");
      return;
    }

    const reason = started.ok
      ? `La versión nueva no respondió en ${Math.floor(this.healthTimeoutMs / 1000)} s`
      : `No arrancó el contenedor: ${started.output}`;
    await this.writeEnvImage(previousImage);
    await this.composeUp();
    await this.rememberFailure(desired.digest, true);
    await this.finish(job, "rolled_back", reason);
  }

  private backupDatabase(from: string, to: string) {
    const stamp = new Date(this.options.clock.now()).toISOString().replace(/[:.]/g, "-");
    const backupDir = path.posix.join(this.options.deployMount, "backups", "postgres");
    const backupPath = path.posix.join(backupDir, `pre-update-${from}-a-${to}-${stamp}.dump`);
    return this.options.files.ensureDir(backupDir).then(() => this.options.command.run([
      ...this.composeArgs(), "exec", "-T", "postgres",
      "sh", "-c", 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom',
    ], { cwd: this.options.deployMount, timeoutMs: 1_800_000, stdoutPath: backupPath }));
  }

  private composeUp() {
    return this.options.command.run([...this.composeArgs(), "up", "-d", "operativo"], {
      cwd: this.options.deployMount,
      timeoutMs: 600_000,
    });
  }

  private composeArgs() {
    return [
      "docker", "compose", "-p", "viggo-operativo", "-f", this.composePath,
      "--env-file", this.envPath, "--project-directory", this.options.hostDeployDir,
    ];
  }

  private async waitForVersion(version: string) {
    const deadline = this.options.clock.now() + this.healthTimeoutMs;
    while (this.options.clock.now() < deadline) {
      try {
        if ((await this.options.http.getStatus()).currentVersion === version) return true;
      } catch {
        // The container can refuse connections while it is being recreated.
      }
      await this.options.clock.sleep(this.pollMs);
    }
    return false;
  }

  private async readEnvImage() {
    const contents = await this.options.files.readText(this.envPath);
    return contents?.split(/\r?\n/).find((line) => line.startsWith(`${IMAGE_VARIABLE}=`))?.split("=", 2)[1]?.trim() ?? "";
  }

  private async writeEnvImage(reference: string) {
    const contents = await this.options.files.readText(this.envPath) ?? "";
    const lines = contents.split(/\r?\n/).filter((line, index, all) => line || index < all.length - 1);
    const index = lines.findIndex((line) => line.startsWith(`${IMAGE_VARIABLE}=`));
    const replacement = `${IMAGE_VARIABLE}=${reference}`;
    if (index >= 0) lines[index] = replacement;
    else lines.push(replacement);
    await this.options.files.writeAtomic(this.envPath, `${lines.join("\n")}\n`);
  }

  private async reportPendingResult() {
    const result = await this.readJson<UpdateResult>(this.resultPath);
    if (!result) return true;
    if (!(await this.options.http.postResult(result))) return false;
    await this.options.files.remove(this.resultPath);
    return true;
  }

  private async finish(job: { id: string; from: string; to: string }, status: UpdateResult["status"], reason: string) {
    const result: UpdateResult = { ...job, status, reason: reason.slice(0, 500) };
    await this.options.files.writeAtomic(this.resultPath, JSON.stringify(result));
  }

  private async isBlocked(digest: string) {
    const entry = (await this.readState()).failedDigests[digest];
    return Boolean(entry?.permanent || (entry && this.options.clock.now() - entry.at < FAILED_RETRY_MS));
  }

  private async rememberFailure(digest: string, permanent: boolean) {
    const state = await this.readState();
    state.failedDigests[digest] = { at: this.options.clock.now(), permanent };
    await this.options.files.writeAtomic(this.statePath, JSON.stringify(state, null, 2));
  }

  private async readState(): Promise<UpdateState> {
    const value = await this.readJson<Partial<UpdateState>>(this.statePath);
    return { failedDigests: value?.failedDigests ?? {} };
  }

  private async readJson<T>(filePath: string): Promise<T | null> {
    try {
      const contents = await this.options.files.readText(filePath);
      return contents ? JSON.parse(contents) as T : null;
    } catch {
      return null;
    }
  }
}
