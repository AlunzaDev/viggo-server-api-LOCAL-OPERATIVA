/**
 * Parking rate of a project, configured in OPERATIVO (it charges offline). Each change is a new
 * version; tickets record the version they were quoted with.
 *
 * How a stay is charged:
 * 1. Up to `toleranceMinutes` (inclusive) it is free.
 * 2. Otherwise the first block (`firstBlockMinutes`) costs `firstBlockPrice`, and every started
 *    fraction of `fractionMinutes` after it costs `fractionPrice` (2 minutes into a fraction
 *    pay the whole fraction).
 * 3. With `dailyMax`, each full 24 h costs at most that much; the time after the last full day
 *    keeps counting fractions (no new first block or tolerance), also capped at `dailyMax`.
 */
export interface ParkingRateRules {
  toleranceMinutes: number;
  firstBlockMinutes: number;
  firstBlockPrice: number;
  fractionMinutes: number;
  fractionPrice: number;
  /** null: no daily cap. */
  dailyMax: number | null;
}

export interface ParkingRate extends ParkingRateRules {
  id: string;
  proyectoId: string;
  version: number;
  createdAt: number;
  /** User who saved this version (empty for system changes). */
  createdBy: string;
}

export interface FeeLine {
  concept: string;
  amount: number;
}

export interface ParkingFee {
  amount: number;
  /** How the amount was reached, in words for the cashier and the configuration screen. */
  lines: FeeLine[];
}
