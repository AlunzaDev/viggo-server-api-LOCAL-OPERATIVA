import {
  RELEASE_PLATFORMS,
  isImageDigest,
  isImageName,
  isReleasePlatform,
  isVersion,
  type ReleasePlatform,
} from "@alunzadev/viggo-contracts";
import { envs, logger } from "../../../config";
import type { AdminHttpClient } from "../../../domain/ports/admin/admin-http-client";
import { InstallationIdentityService } from "../installation/installation-identity.service";

/** What a device should run, as ADMINISTRATIVO answers it in GET /api/sync/releases. */
export interface DesiredRelease {
  version: string;
  image: string;
  digest: string;
  platform: ReleasePlatform;
  channel: "general" | "pilot";
}

export const parseDesiredRelease = (value: unknown, platform: ReleasePlatform): DesiredRelease | null => {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (
    !isVersion(item.version) ||
    !isImageName(item.image) ||
    !isImageDigest(item.digest) ||
    item.platform !== platform ||
    (item.channel !== "general" && item.channel !== "pilot")
  ) {
    return null;
  }
  return {
    version: item.version.trim(),
    image: item.image,
    digest: item.digest,
    platform,
    channel: item.channel,
  };
};

/**
 * Keeps the expendedora version each platform should run (LOCAL-OPERATIVA#25). When ADMIN
 * cannot be reached the last good answer stays, so devices are not told to roll back.
 */
export class DesiredReleaseService {
  private expendedora = new Map<ReleasePlatform, DesiredRelease>();
  private operativo: DesiredRelease | null = null;

  constructor(private readonly adminHttp: AdminHttpClient) {}

  /** Asks ADMINISTRATIVO; true when it answered. */
  async refresh(): Promise<boolean> {
    const credentials = await InstallationIdentityService.getCloudCredentials();
    if (!credentials) return false;

    const response = await this.adminHttp.request(
      `${envs.ADMINISTRATIVO_API_URL.replace(/\/+$/, "")}/api/sync/releases`,
      { method: "GET", headers: InstallationIdentityService.cloudHeaders(credentials) },
    );
    InstallationIdentityService.handleCloudResponse(response);
    if (!response.ok) {
      logger.warn("[OPERATIVO releases] No se pudo consultar la version deseada", { status: response.status });
      return false;
    }

    const body = (await response.json().catch(() => null)) as {
      expendedora?: Record<string, unknown>;
      operativo?: unknown;
    } | null;
    const next = new Map<ReleasePlatform, DesiredRelease>();
    for (const platform of RELEASE_PLATFORMS) {
      const desired = parseDesiredRelease(body?.expendedora?.[platform], platform);
      if (desired) next.set(platform, desired);
    }
    this.expendedora = next;
    this.operativo = parseDesiredRelease(body?.operativo, "linux/amd64");
    return true;
  }

  forExpendedora(platform: unknown): DesiredRelease | null {
    return isReleasePlatform(platform) ? this.expendedora.get(platform) ?? null : null;
  }

  forOperativo(): DesiredRelease | null {
    return this.operativo;
  }
}
