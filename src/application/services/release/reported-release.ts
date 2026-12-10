import { isReleasePlatform, isVersion, type ReleasePlatform } from "@alunzadev/viggo-contracts";

export interface ReportedRelease {
  version: string;
  platform: ReleasePlatform;
}

/** A `{ version, platform }` reported by a device; null when not well formed. */
export const reportedRelease = (value: unknown): ReportedRelease | null => {
  if (!value || typeof value !== "object") return null;
  const { version, platform } = value as Record<string, unknown>;
  return isVersion(version) && isReleasePlatform(platform)
    ? { version: version.trim(), platform }
    : null;
};

const ARCHITECTURES: Record<string, string> = { x64: "amd64", arm64: "arm64" };

/** The platform this process runs on, as a release platform; null outside Linux (for example in development on Windows). */
export const currentPlatform = (
  platform: string = process.platform,
  arch: string = process.arch,
): ReleasePlatform | null => {
  const candidate = `${platform}/${ARCHITECTURES[arch] ?? arch}`;
  return isReleasePlatform(candidate) ? candidate : null;
};

/** OPERATIVO's own version and platform, for the heartbeat snapshot. */
export const operativoRelease = (
  version: string,
  platform: ReleasePlatform | null = currentPlatform(),
): ReportedRelease | null => reportedRelease({ version, platform });
