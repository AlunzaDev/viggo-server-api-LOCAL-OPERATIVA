import { describe, expect, it } from "vitest";
import { TicketListQueryDto } from "../../../../src/domain/dtos/parking/ticket-list-query.dto";
import { TicketEntity } from "../../../../src/domain/entities/parking/ticket.entity";
import { assertPaidTicketForExit, filterTickets, isInDateRange, normalizeIdempotencyKey } from "../../../../src/domain/policies/parking/ticket-policy";

const ticket = (id: string, proyecto: string, horaInicio: number, pagado = false, status: "ACTIVE" | "COMPLETED" | "FRAUD" = "ACTIVE") => new TicketEntity({
  id, proyecto, horaInicio, pagado, status,
  idBoleto: `Boleto-${id}`, usuario: "Ángel", entrada: "gate", horaConsulta: -1,
  horaCobro: -1, horaSalida: -1, duracion: 0, monto: 0,
});

const query = (input: Record<string, unknown>, period: { from?: number; to?: number } = {}) => {
  const [error, result] = TicketListQueryDto.create(input, period);
  if (!result) throw new Error(error);
  return result;
};

describe("ticket policy", () => {
  it("trims keys and treats missing or blank keys as absent", () => {
    expect(normalizeIdempotencyKey()).toBeUndefined();
    expect(normalizeIdempotencyKey("  ")).toBeUndefined();
    expect(normalizeIdempotencyKey("  abcdef0123456789  ")).toBe("abcdef0123456789");
  });

  it("accepts the inclusive length limits and the existing alphabet", () => {
    const minimum = "aB0._:-123456789";
    expect(minimum.length).toBe(16);
    expect(normalizeIdempotencyKey(minimum)).toBe(minimum);
    expect(normalizeIdempotencyKey("x".repeat(128))).toBe("x".repeat(128));
  });

  it("rejects short, long or invalid keys with the existing HTTP error", () => {
    for (const key of ["x".repeat(15), "x".repeat(129), "abcdefgh ijklmnop", "abcdefgh/ijklmnop"]) {
      expect(() => normalizeIdempotencyKey(key)).toThrow(expect.objectContaining({
        statusCode: 400, code: "INVALID_IDEMPOTENCY_KEY", details: { idempotencyKey: key },
      }));
    }
  });

  it("includes both date boundaries and allows absent bounds", () => {
    expect(isInDateRange(10, 10, 20)).toBe(true);
    expect(isInDateRange(20, 10, 20)).toBe(true);
    expect(isInDateRange(9, 10, 20)).toBe(false);
    expect(isInDateRange(21, 10, 20)).toBe(false);
    expect(isInDateRange(0)).toBe(true);
  });

  it("combines project access, status, paid flag, period and accent-insensitive search", () => {
    const older = ticket("1", "p1", 10);
    const newer = ticket("2", "p1", 20);
    const input = [older, newer, ticket("3", "p2", 20), ticket("4", "p1", 15, true), ticket("5", "p1", 21), ticket("6", "p1", 15, false, "FRAUD")];
    const filtered = filterTickets(input, query({ status: "active", pagado: false, search: "ANGEL" }, { from: 10, to: 20 }), { all: false, allowed: ["p1"] });
    expect(filtered).toEqual([newer, older]);
    expect(input[0]).toBe(older);
    expect(filterTickets(input, query({ proyecto: "p2" }), { all: true, allowed: [] })).toEqual([input[2]]);
    expect(filterTickets(input, query({ search: "unknown" }), { all: true, allowed: [] })).toEqual([]);
  });

  it("only authorizes an existing paid ticket to exit", () => {
    expect(() => assertPaidTicketForExit({ pagado: true })).not.toThrow();
    for (const value of [null, undefined, { pagado: false }]) {
      expect(() => assertPaidTicketForExit(value)).toThrow("No cuenta con un ticket pagado para salir");
    }
  });
});
