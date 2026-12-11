import { describe, expect, it } from "vitest";
import { UpdateStatusService } from "../../src/application/services/release/update-status.service";
import type { DesiredReleaseService } from "../../src/application/services/release/desired-release.service";
import type { UpdateBlockers, UpdateReadinessRepository } from "../../src/domain/repositories/system/update-readiness.repository";

const desired = {
  version: "1.2.0",
  image: "cejadali/viggo-operativo",
  digest: `sha256:${"a".repeat(64)}`,
  platform: "linux/amd64" as const,
  channel: "general" as const,
};

const status = (blockers: UpdateBlockers) => new UpdateStatusService(
  { findBlockers: async () => blockers } as UpdateReadinessRepository,
  { forOperativo: () => desired } as DesiredReleaseService,
  () => "1.1.0",
).getStatus();

describe("UpdateStatusService", () => {
  it("blocks an update while a cash payment is in progress", async () => {
    expect(await status({ cashPaymentInProgress: true, cashRegisterShiftClosing: false })).toMatchObject({
      canUpdate: false,
      blockedBy: ["cash_payment_in_progress"],
    });
  });

  it("blocks an update while an open shift already has its cut", async () => {
    expect(await status({ cashPaymentInProgress: false, cashRegisterShiftClosing: true })).toMatchObject({
      canUpdate: false,
      blockedBy: ["cash_register_shift_closing"],
    });
  });

  it("allows the update without pending cash work", async () => {
    expect(await status({ cashPaymentInProgress: false, cashRegisterShiftClosing: false })).toEqual({
      currentVersion: "1.1.0",
      desired,
      canUpdate: true,
      blockedBy: [],
    });
  });
});
