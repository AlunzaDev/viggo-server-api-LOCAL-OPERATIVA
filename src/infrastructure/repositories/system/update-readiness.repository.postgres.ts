import { PostgresDatabase } from "../../../data/postgres";
import type { UpdateBlockers } from "../../../domain/repositories/system/update-readiness.repository";
import { UpdateReadinessRepository } from "../../../domain/repositories/system/update-readiness.repository";

export class UpdateReadinessPostgresRepository extends UpdateReadinessRepository {
  async findBlockers(): Promise<UpdateBlockers> {
    const [cashPayments, closingShifts] = await Promise.all([
      PostgresDatabase.client.cashPaymentSession.count({
        where: { status: { in: ["created", "pending_cash", "partially_paid"] } },
      }),
      PostgresDatabase.client.cashRegisterShift.count({
        where: { status: "open", cut: { isNot: null } },
      }),
    ]);
    return {
      cashPaymentInProgress: cashPayments > 0,
      cashRegisterShiftClosing: closingShifts > 0,
    };
  }
}
