import { randomUUID } from "node:crypto";
import { OperativoSelfUpdater } from "./self-updater";
import { FetchUpdaterHttp, NodeCommandRunner, NodeUpdaterFiles, systemClock } from "./runtime";

const deployMount = "/deploy";
const hostDeployDir = String(process.env.VIGGO_DEPLOY_DIR ?? "").trim();
const operativoUrl = String(process.env.OPERATIVO_URL ?? "http://operativo:8080").replace(/\/+$/, "");

if (!hostDeployDir) throw new Error("VIGGO_DEPLOY_DIR es requerido");

const updater = new OperativoSelfUpdater({
  deployMount,
  hostDeployDir,
  command: new NodeCommandRunner(),
  files: new NodeUpdaterFiles(),
  http: new FetchUpdaterHttp(operativoUrl),
  clock: systemClock,
  createId: randomUUID,
});

const run = async () => {
  while (true) {
    try {
      await updater.tick();
    } catch (error) {
      process.stderr.write(`[OPERATIVO updater] Falló el ciclo de actualización: ${error instanceof Error ? error.message : String(error)}\n`);
    }
    await systemClock.sleep(60_000);
  }
};

void run();
