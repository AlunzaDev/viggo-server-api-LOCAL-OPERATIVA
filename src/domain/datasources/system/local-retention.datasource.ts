import type { LocalRetentionTarget } from "../../policies/retention/local-retention-policy";

export abstract class LocalRetentionDatasource {
  /** Deletes at most `limit` rows (shifts, for cash_shifts) older than `before`; returns how many. */
  abstract purgeBatch(target: LocalRetentionTarget, before: number, limit: number): Promise<number>;
}
