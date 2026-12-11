export interface UpdateBlockers {
  cashPaymentInProgress: boolean;
  cashRegisterShiftClosing: boolean;
}

export abstract class UpdateReadinessRepository {
  abstract findBlockers(): Promise<UpdateBlockers>;
}
