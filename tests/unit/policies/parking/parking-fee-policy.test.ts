import { describe, expect, it } from "vitest";
import type { ParkingRateRules } from "../../../../src/domain/entities/parking/parking-rate.entity";
import { parkingDurationMinutes, quoteParkingFee, validateParkingRate } from "../../../../src/domain/policies/parking/parking-fee-policy";

const rate: ParkingRateRules = {
  toleranceMinutes: 15, firstBlockMinutes: 60, firstBlockPrice: 20,
  fractionMinutes: 15, fractionPrice: 5, dailyMax: 150,
};
const start = Date.UTC(2026, 0, 1);

describe("parking fee policy", () => {
  it("rounds at half a minute and clamps negative stays to zero", () => {
    expect(parkingDurationMinutes(start, start + 29_999)).toBe(0);
    expect(parkingDurationMinutes(start, start + 30_000)).toBe(1);
    expect(parkingDurationMinutes(start, start - 60_000)).toBe(0);
  });

  it("uses the legacy price only when no configured rate is present", () => {
    expect(quoteParkingFee(null, 59).amount).toBe(10);
    expect(quoteParkingFee(undefined, 60).amount).toBe(20);
    expect(quoteParkingFee(rate, 0).amount).toBe(0);
  });

  it("preserves tolerance, started fractions and daily caps", () => {
    expect(quoteParkingFee(rate, 15).amount).toBe(0);
    expect(quoteParkingFee(rate, 16).amount).toBe(20);
    expect(quoteParkingFee(rate, 60).amount).toBe(20);
    expect(quoteParkingFee(rate, 61).amount).toBe(25);
    expect(quoteParkingFee(rate, 1440).amount).toBe(150);
    expect(quoteParkingFee(rate, 1441).amount).toBe(155);
    expect(quoteParkingFee({ ...rate, dailyMax: null }, 1440).amount).toBe(480);
  });

  it("retains the existing rate validation and monetary precision", () => {
    expect(validateParkingRate(rate)).toBeNull();
    expect(validateParkingRate({ ...rate, toleranceMinutes: -1 })).toContain("tolerancia");
    expect(validateParkingRate({ ...rate, fractionPrice: 1.001 })).toContain("decimales");
    expect(validateParkingRate({ ...rate, dailyMax: 19 })).toContain("tope");
    expect(quoteParkingFee({ ...rate, firstBlockPrice: 20.01, fractionPrice: 5.02 }, 61).amount).toBe(25.03);
  });
});
