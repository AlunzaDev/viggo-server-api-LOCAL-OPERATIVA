import { describe, expect, it } from "vitest";
import { assertPensionPassage, assertPensionPassUsable, isPensionPassExpired, validatePensionPassSchedule } from "../../../../src/domain/policies/pension/pension-access-policy";

const pass = { usuario: "u1", estado: true, vigent: true };
const schedule = { validez: [{ weekDay: 3, from: [22, 30], to: [23, 30] }] };
const at = Date.UTC(2026, 9, 22, 5, 30);

describe("pension access policy", () => {
  it("allows the owner or an unassigned pass, but rejects other users and inactive passes", () => {
    expect(() => assertPensionPassUsable(pass, "u1")).not.toThrow();
    expect(() => assertPensionPassUsable({ ...pass, usuario: null }, "u2")).not.toThrow();
    expect(() => assertPensionPassUsable(pass, "u2")).toThrow(expect.objectContaining({ statusCode: 401 }));
    expect(() => assertPensionPassUsable({ ...pass, estado: false }, "u1")).toThrow("La pension no esta vigente");
    expect(() => assertPensionPassUsable({ ...pass, vigent: false }, "u1")).toThrow("La pension no esta vigente");
  });

  it("keeps the unlimited sentinel and expires strictly after the end", () => {
    expect(isPensionPassExpired(-1, at)).toBe(false);
    expect(isPensionPassExpired(at, at - 1)).toBe(false);
    expect(isPensionPassExpired(at, at)).toBe(false);
    expect(isPensionPassExpired(at, at + 1)).toBe(true);
  });

  it("accepts the correct entry and exit and rejects repeated passages", () => {
    expect(() => assertPensionPassage(false, "ENTRADA")).not.toThrow();
    expect(() => assertPensionPassage(true, "SALIDA")).not.toThrow();
    expect(() => assertPensionPassage(true, "ENTRADA")).toThrow(expect.objectContaining({ statusCode: 400, code: "PENSION_PASSBACK_ENTRY" }));
    expect(() => assertPensionPassage(false, "SALIDA")).toThrow(expect.objectContaining({ statusCode: 400, code: "PENSION_PASSBACK_EXIT" }));
  });

  it("uses the parking zone, includes both minute boundaries and falls back for invalid zones", () => {
    expect(() => validatePensionPassSchedule(schedule, "America/Mexico_City", at)).not.toThrow();
    expect(() => validatePensionPassSchedule(schedule, "America/Tijuana", at)).not.toThrow();
    expect(() => validatePensionPassSchedule(schedule, "Marte/Olympus", at)).not.toThrow();
    expect(() => validatePensionPassSchedule(schedule, "America/Cancun", at)).toThrow("No hay horario configurado para este dia");
    expect(() => validatePensionPassSchedule(schedule, "America/Mexico_City", at + 60_000)).toThrow("Se encuentra fuera del rango de horas");
    expect(() => validatePensionPassSchedule(schedule, "America/Tijuana", at - 60_000)).toThrow("Se encuentra fuera del rango de horas");
  });
});
