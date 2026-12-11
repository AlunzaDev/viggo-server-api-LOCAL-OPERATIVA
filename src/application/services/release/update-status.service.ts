import type { UpdateReadinessRepository } from "../../../domain/repositories/system/update-readiness.repository";
import type { DesiredReleaseService } from "./desired-release.service";

export const UPDATE_BLOCKERS = {
  cashPayment: "cash_payment_in_progress",
  cashRegisterShift: "cash_register_shift_closing",
} as const;

export class UpdateStatusService {
  constructor(
    private readonly readiness: UpdateReadinessRepository,
    private readonly releases: DesiredReleaseService,
    private readonly currentVersion: () => string,
  ) {}

  async getStatus() {
    const state = await this.readiness.findBlockers();
    const blockedBy = [
      ...(state.cashPaymentInProgress ? [UPDATE_BLOCKERS.cashPayment] : []),
      ...(state.cashRegisterShiftClosing ? [UPDATE_BLOCKERS.cashRegisterShift] : []),
    ];
    return {
      currentVersion: this.currentVersion(),
      desired: this.releases.forOperativo(),
      canUpdate: blockedBy.length === 0,
      blockedBy,
    };
  }
}
