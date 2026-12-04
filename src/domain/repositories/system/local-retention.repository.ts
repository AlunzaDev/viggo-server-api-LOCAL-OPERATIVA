import type { LocalRetentionTarget } from "../../policies/retention/local-retention-policy";

export abstract class LocalRetentionRepository {
  abstract purgeBatch(target: LocalRetentionTarget, before: number, limit: number): Promise<number>;
}
