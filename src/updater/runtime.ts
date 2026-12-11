import { createWriteStream } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { finished } from "node:stream/promises";
import type { CommandOptions, UpdaterClock, UpdaterCommandRunner, UpdaterFiles, UpdaterHttp, UpdateResult, UpdateStatusResponse } from "./self-updater";

export class NodeUpdaterFiles implements UpdaterFiles {
  async readText(filePath: string) {
    try { return await readFile(filePath, "utf8"); } catch { return null; }
  }

  async writeAtomic(filePath: string, contents: string) {
    await mkdir(path.dirname(filePath), { recursive: true });
    const temporary = path.join(path.dirname(filePath), `.${path.basename(filePath)}.tmp`);
    await writeFile(temporary, contents, "utf8");
    await rename(temporary, filePath);
  }

  remove(filePath: string) { return rm(filePath, { force: true }); }
  ensureDir(directory: string) { return mkdir(directory, { recursive: true }).then(() => undefined); }
}

export class NodeCommandRunner implements UpdaterCommandRunner {
  run(args: string[], options: CommandOptions): Promise<{ ok: boolean; output: string }> {
    return new Promise((resolve) => {
      const output: Buffer[] = [];
      const stdout = options.stdoutPath ? createWriteStream(options.stdoutPath) : undefined;
      const child = spawn(args[0], args.slice(1), {
        cwd: options.cwd,
        stdio: ["ignore", stdout ? "pipe" : "ignore", "pipe"],
      });
      if (stdout && child.stdout) child.stdout.pipe(stdout);
      child.stderr?.on("data", (chunk: Buffer) => output.push(chunk));
      const timeout = setTimeout(() => child.kill("SIGKILL"), options.timeoutMs);
      child.on("error", (error) => output.push(Buffer.from(error.message)));
      child.on("close", async (code) => {
        clearTimeout(timeout);
        if (stdout) await finished(stdout).catch((error: unknown) => output.push(Buffer.from(String(error))));
        resolve({ ok: code === 0, output: Buffer.concat(output).toString("utf8").trim().slice(-500) });
      });
    });
  }
}

export class FetchUpdaterHttp implements UpdaterHttp {
  constructor(private readonly operativoUrl: string) {}

  async getStatus(): Promise<UpdateStatusResponse> {
    const response = await fetch(`${this.operativoUrl}/api/system/update-status`);
    if (!response.ok) throw new Error(`update-status respondió ${response.status}`);
    return response.json() as Promise<UpdateStatusResponse>;
  }

  async postResult(result: UpdateResult): Promise<boolean> {
    const response = await fetch(`${this.operativoUrl}/api/system/update-result`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(result),
    });
    return response.ok;
  }
}

export const systemClock: UpdaterClock = {
  now: () => Date.now(),
  sleep: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
};
