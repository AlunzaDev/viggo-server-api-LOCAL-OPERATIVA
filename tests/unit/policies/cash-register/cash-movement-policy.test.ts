import { describe, expect, it } from "vitest";
import type { CashRegisterMovementEntity } from "../../../../src/domain/entities/cash-register/cash-register-movement.entity";
import { assertClosingDifferenceExplained, buildCutPreview, buildShiftSummary, calculateCountTotal, normalizeCountLine, resolveDirectionFromType, summarizeShifts, sumMovementTotals } from "../../../../src/domain/policies/cash-register/cash-movement-policy";

const shift = { openingAmount: 100 };
const movements: Pick<CashRegisterMovementEntity, "direction" | "type" | "amount">[] = [
  { direction: "in", type: "opening_fund", amount: 100 },
  { direction: "in", type: "ticket_payment_income", amount: 20.1 },
  { direction: "in", type: "manual_income", amount: 0.2 },
  { direction: "out", type: "refund", amount: 5 },
];

describe("cash movement policy", () => {
  it("classifies all existing movement types with the original default", () => {
    for (const type of ["manual_expense", "cash_withdrawal", "refund"] as const) expect(resolveDirectionFromType(type)).toBe("out");
    for (const type of ["opening_fund", "ticket_payment_income", "manual_income", "adjustment"] as const) expect(resolveDirectionFromType(type)).toBe("in");
  });

  it("normalizes denominations without changing the existing rounding", () => {
    expect(normalizeCountLine({ label: "  moneda ", value: 0.1, quantity: 3 })).toEqual({ label: "moneda", value: 0.1, quantity: 3, subtotal: 0.3 });
    expect(normalizeCountLine({ label: "zero", value: 0, quantity: 0 }).subtotal).toBe(0);
    expect(calculateCountTotal([{ value: 0.1, quantity: 3 }, { value: 0.2, quantity: 1 }])).toBe(0.5);
    expect(calculateCountTotal([])).toBe(0);
  });

  it("rejects blank labels and negative or nonfinite denomination values", () => {
    expect(() => normalizeCountLine({ label: " ", value: 1, quantity: 1 })).toThrow("Cada denominacion debe tener etiqueta");
    expect(() => normalizeCountLine({ label: "x", value: -1, quantity: 1 })).toThrow("El valor de la denominacion no es valido");
    expect(() => normalizeCountLine({ label: "x", value: Infinity, quantity: 1 })).toThrow("El valor de la denominacion no es valido");
    expect(() => normalizeCountLine({ label: "x", value: 1, quantity: -1 })).toThrow("La cantidad de la denominacion no es valida");
    expect(() => normalizeCountLine({ label: "x", value: 1, quantity: NaN })).toThrow("La cantidad de la denominacion no es valida");
  });

  it("excludes opening funds from income and reports absent counts and cuts", () => {
    expect(sumMovementTotals(movements)).toEqual({ totalIn: 20.3, totalOut: 5 });
    expect(buildShiftSummary(shift, movements, undefined, null)).toEqual({ openingAmount: 100, totalIn: 20.3, totalOut: 5, expectedAmount: 115.3, countedAmount: null, differenceAmount: null, hasCut: false, cutStatus: null });
    expect(buildShiftSummary(shift, movements, { totalAmount: 110 }, { status: "short" })).toMatchObject({ countedAmount: 110, differenceAmount: -5.3, hasCut: true, cutStatus: "short" });
  });

  it("distinguishes balanced, short and over cuts and requires a count", () => {
    expect(buildCutPreview(shift, movements, { totalAmount: 115.3 })).toMatchObject({ status: "balanced", differenceAmount: 0 });
    expect(buildCutPreview(shift, movements, { totalAmount: 110 })).toMatchObject({ status: "short", differenceAmount: -5.3 });
    expect(buildCutPreview(shift, movements, { totalAmount: 120 })).toMatchObject({ status: "over", differenceAmount: 4.7 });
    expect(() => buildCutPreview(shift, movements, null)).toThrow("Debes registrar un conteo antes de generar el corte");
  });

  it("requires a nonblank note only when the projected count differs", () => {
    expect(() => assertClosingDifferenceExplained(shift, movements, [{ value: 115.3, quantity: 1 }])).not.toThrow();
    expect(() => assertClosingDifferenceExplained(shift, movements, [], " ")).toThrow("Captura una nota explicando la diferencia antes de cerrar el turno");
    expect(() => assertClosingDifferenceExplained(shift, movements, [], "Ajuste")).not.toThrow();
  });

  it("aggregates shift summaries, preserves null handling and rounds totals", () => {
    const first = buildShiftSummary(shift, movements, undefined, null);
    const second = buildShiftSummary(shift, [], { totalAmount: 99.5 }, { status: "short" });
    expect(summarizeShifts([{ shift: { status: "open" }, summary: first }, { shift: { status: "closed" }, summary: second }])).toEqual({ totalShifts: 2, openShifts: 1, closedShifts: 1, openingAmount: 200, totalIn: 20.3, totalOut: 5, expectedAmount: 215.3, countedAmount: 99.5, differenceAmount: -0.5 });
    expect(summarizeShifts([])).toEqual({ totalShifts: 0, openShifts: 0, closedShifts: 0, openingAmount: 0, totalIn: 0, totalOut: 0, expectedAmount: 0, countedAmount: 0, differenceAmount: 0 });
  });
});
