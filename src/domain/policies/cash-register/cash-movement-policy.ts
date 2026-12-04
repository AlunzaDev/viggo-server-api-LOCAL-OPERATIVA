import { CustomError } from "../../errors/custom.error";
import type { CashRegisterCountEntity, CashRegisterCountLine } from "../../entities/cash-register/cash-register-count.entity";
import type { CashRegisterCutEntity, CashRegisterCutStatus } from "../../entities/cash-register/cash-register-cut.entity";
import type { CashRegisterMovementEntity, CashRegisterMovementType } from "../../entities/cash-register/cash-register-movement.entity";
import type { CashRegisterShiftEntity } from "../../entities/cash-register/cash-register-shift.entity";

export function resolveDirectionFromType(type: CashRegisterMovementType) {
  switch (type) {
    case "manual_expense":
    case "cash_withdrawal":
    case "refund":
      return "out";
    default:
      return "in";
  }
}

export function normalizeCountLine(line: {
  label: string;
  value: number;
  quantity: number;
}): CashRegisterCountLine {
  const label = String(line.label ?? "").trim();
  const value = Number(line.value ?? 0);
  const quantity = Number(line.quantity ?? 0);

  if (!label) {
    throw CustomError.badRequest("Cada denominacion debe tener etiqueta");
  }

  if (!Number.isFinite(value) || value < 0) {
    throw CustomError.badRequest("El valor de la denominacion no es valido");
  }

  if (!Number.isFinite(quantity) || quantity < 0) {
    throw CustomError.badRequest("La cantidad de la denominacion no es valida");
  }

  return {
    label,
    value,
    quantity,
    subtotal: Number((value * quantity).toFixed(2)),
  };
}

export function calculateCountTotal(
  lines: Array<{
    value: number;
    quantity: number;
  }>,
) {
  return Number(
    lines
      .reduce((sum, line) => {
        const value = Number(line.value ?? 0);
        const quantity = Number(line.quantity ?? 0);
        return sum + value * quantity;
      }, 0)
      .toFixed(2),
  );
}

export function buildShiftSummary(
  shift: Pick<CashRegisterShiftEntity, "openingAmount">,
  movements: Pick<CashRegisterMovementEntity, "direction" | "type" | "amount">[],
  latestCount: Pick<CashRegisterCountEntity, "totalAmount"> | null | undefined,
  cut: Pick<CashRegisterCutEntity, "status"> | null,
) {
  const totals = sumMovementTotals(movements);
  const expectedAmount = Number(
    (shift.openingAmount + totals.totalIn - totals.totalOut).toFixed(2),
  );

  return {
    openingAmount: shift.openingAmount,
    totalIn: totals.totalIn,
    totalOut: totals.totalOut,
    expectedAmount,
    countedAmount: latestCount?.totalAmount ?? null,
    differenceAmount: latestCount
      ? Number((latestCount.totalAmount - expectedAmount).toFixed(2))
      : null,
    hasCut: Boolean(cut),
    cutStatus: cut?.status ?? null,
  };
}

export function buildCutPreview(
  shift: Pick<CashRegisterShiftEntity, "openingAmount">,
  movements: Pick<CashRegisterMovementEntity, "direction" | "type" | "amount">[],
  latestCount: Pick<CashRegisterCountEntity, "totalAmount"> | null,
): {
  openingAmount: number;
  totalIn: number;
  totalOut: number;
  expectedAmount: number;
  countedAmount: number;
  differenceAmount: number;
  status: CashRegisterCutStatus;
} {
  if (!latestCount) {
    throw CustomError.badRequest(
      "Debes registrar un conteo antes de generar el corte",
    );
  }

  const totals = sumMovementTotals(movements);
  const expectedAmount = Number(
    (shift.openingAmount + totals.totalIn - totals.totalOut).toFixed(2),
  );
  const countedAmount = Number(latestCount.totalAmount.toFixed(2));
  const differenceAmount = Number((countedAmount - expectedAmount).toFixed(2));

  let status: CashRegisterCutStatus = "balanced";
  if (differenceAmount < 0) status = "short";
  if (differenceAmount > 0) status = "over";

  return {
    openingAmount: shift.openingAmount,
    totalIn: totals.totalIn,
    totalOut: totals.totalOut,
    expectedAmount,
    countedAmount,
    differenceAmount,
    status,
  };
}

export function sumMovementTotals(movements: Pick<CashRegisterMovementEntity, "direction" | "type" | "amount">[]) {
  const totalIn = Number(
    movements
      .filter(
        (movement) =>
          movement.direction === "in" && movement.type !== "opening_fund",
      )
      .reduce((sum, movement) => sum + movement.amount, 0)
      .toFixed(2),
  );

  const totalOut = Number(
    movements
      .filter((movement) => movement.direction === "out")
      .reduce((sum, movement) => sum + movement.amount, 0)
      .toFixed(2),
  );

  return { totalIn, totalOut };
}

export function summarizeShifts(items: Array<{
  shift: Pick<CashRegisterShiftEntity, "status">;
  summary: ReturnType<typeof buildShiftSummary>;
}>) {
  const totals = items.reduce(
    (summary, item) => {
      summary.totalShifts += 1;
      if (item.shift.status === "open") summary.openShifts += 1;
      if (item.shift.status === "closed") summary.closedShifts += 1;
      summary.openingAmount += item.summary.openingAmount;
      summary.totalIn += item.summary.totalIn;
      summary.totalOut += item.summary.totalOut;
      summary.expectedAmount += item.summary.expectedAmount;
      summary.countedAmount += item.summary.countedAmount ?? 0;
      summary.differenceAmount += item.summary.differenceAmount ?? 0;
      return summary;
    },
    {
      totalShifts: 0,
      openShifts: 0,
      closedShifts: 0,
      openingAmount: 0,
      totalIn: 0,
      totalOut: 0,
      expectedAmount: 0,
      countedAmount: 0,
      differenceAmount: 0,
    },
  );

  return Object.fromEntries(
    Object.entries(totals).map(([key, value]) => [
      key,
      Number(value.toFixed(2)),
    ]),
  );
}

export function assertClosingDifferenceExplained(
  shift: Pick<CashRegisterShiftEntity, "openingAmount">,
  movements: Pick<CashRegisterMovementEntity, "direction" | "type" | "amount">[],
  denominations: Array<{ value: number; quantity: number }>,
  notes?: string,
): void {
  const totals = sumMovementTotals(movements);
  const expectedAmount = Number(
    (shift.openingAmount + totals.totalIn - totals.totalOut).toFixed(2),
  );
  const countedAmount = calculateCountTotal(denominations);
  const projectedDifference = Number((countedAmount - expectedAmount).toFixed(2));

  if (projectedDifference !== 0 && !notes?.trim()) {
    throw CustomError.badRequest(
      "Captura una nota explicando la diferencia antes de cerrar el turno",
    );
  }
}
