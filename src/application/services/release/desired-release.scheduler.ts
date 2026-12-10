import { envs, logger } from "../../../config";
import type { DesiredReleaseService } from "./desired-release.service";

export class DesiredReleaseScheduler {
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(private readonly service: DesiredReleaseService) {}

  start() {
    if (this.timer) return;
    const tick = () => void this.runOnce();
    this.timer = setInterval(tick, envs.RELEASES_SYNC_INTERVAL_MS);
    setTimeout(tick, 5_000);
    logger.info(`[OPERATIVO releases] Consulta de version deseada cada ${envs.RELEASES_SYNC_INTERVAL_MS}ms`);
  }

  private async runOnce() {
    if (this.running) return;
    this.running = true;
    try {
      await this.service.refresh();
    } catch (error) {
      logger.warn("[OPERATIVO releases] Error al consultar la version deseada", {
        reason: error instanceof Error ? error.message : String(error),
      });
    } finally {
      this.running = false;
    }
  }
}
