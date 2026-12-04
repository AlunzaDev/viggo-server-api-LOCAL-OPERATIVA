import { describe, expect, it } from "vitest";
import { localRetentionPlan, retentionCutoff } from "../../../../src/domain/policies/retention/local-retention-policy";

const now = Date.UTC(2026, 0, 15, 12, 30);

describe("local retention policy", () => {
  it("preserves the full deletion order and the independent retention periods", () => {
    expect(localRetentionPlan({ operation: 180, audit: 90, commandReceipts: 30 })).toEqual([
      { target: "cash_shifts", days: 180 },
      { target: "cash_payment_sessions", days: 180 },
      { target: "tickets", days: 180 },
      { target: "payments", days: 180 },
      { target: "pension_moves", days: 180 },
      { target: "config_sync_audits", days: 90 },
      { target: "binding_requests", days: 90 },
      { target: "command_receipts", days: 30 },
    ]);
  });

  it("excludes zero and negative retention periods independently", () => {
    expect(localRetentionPlan({ operation: 0, audit: -1, commandReceipts: 1 })).toEqual([{ target: "command_receipts", days: 1 }]);
    expect(localRetentionPlan({ operation: 0, audit: 0, commandReceipts: 0 })).toEqual([]);
  });

  it("computes the cutoff in fixed 24-hour days from the supplied instant", () => {
    expect(retentionCutoff(now, 0)).toBe(now);
    expect(retentionCutoff(now, 1)).toBe(Date.UTC(2026, 0, 14, 12, 30));
    expect(retentionCutoff(now, 15)).toBe(Date.UTC(2025, 11, 31, 12, 30));
  });
});
