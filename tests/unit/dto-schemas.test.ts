import { describe, expect, it } from "vitest";
import {
  CreatePensionMoveSchema, CreateTicketSchema, LoginCorreoSchema, ModuleListQuerySchema,
  UpdateBarrierBlasterHighScoreSchema, UpdatePensionMoveSchema, UpdateTicketSchema,
} from "../../src/domain/dtos";

const firstMessage = (result: { success: boolean; error?: { issues: { message: string }[] } }) => result.error?.issues[0]?.message;

describe("esquemas zod de entrada", () => {
  it("normaliza el correo y valida la app del login", () => {
    expect(LoginCorreoSchema.safeParse({ correo: " A@B.MX ", password: " x ", app: "OPERATIVE_WEB" }).data)
      .toMatchObject({ correo: "a@b.mx", password: " x " });
    expect(firstMessage(LoginCorreoSchema.safeParse({ correo: "a@b.mx", password: "x" }))).toBe("'app' es requerida");
    expect(firstMessage(LoginCorreoSchema.safeParse({ correo: "a@b.mx", password: "x", app: "OTRA" }))).toBe("'app' contiene un valor inválido");
  });

  it("valida el puntaje como entero en rango", () => {
    expect(firstMessage(UpdateBarrierBlasterHighScoreSchema.safeParse({ score: 1.5 }))).toBe("El score debe ser un numero entero");
    expect(firstMessage(UpdateBarrierBlasterHighScoreSchema.safeParse({ score: -1 }))).toBe("El score debe estar entre 0 y 1000000000");
    expect(UpdateBarrierBlasterHighScoreSchema.parse({ score: 10 })).toEqual({ score: 10 });
  });

  it("crea el ticket activo y sin cobro aunque el cuerpo diga otra cosa", () => {
    const ticket = CreateTicketSchema.parse({ proyecto: "p", entrada: "e", usuario: "u", idBoleto: "b", horaInicio: "5", monto: 99, pagado: true });
    expect(ticket).toMatchObject({ horaInicio: 5, horaConsulta: -1, horaSalida: -1, duracion: 0, horaCobro: -1, monto: 0, pagado: false, status: "ACTIVE" });
    expect(firstMessage(CreateTicketSchema.safeParse({ proyecto: "p", entrada: "e", usuario: "u", idBoleto: "b" }))).toBe("'horaInicio' es requerido");
  });

  it("no permite editar campos financieros del ticket", () => {
    expect(firstMessage(UpdateTicketSchema.safeParse({ monto: 1, pagado: true })))
      .toBe("Los campos financieros solo pueden cambiar durante un cobro confirmado: pagado, monto");
    expect(UpdateTicketSchema.parse({ proyecto: " p ", status: "OTRO" })).toMatchObject({ proyecto: "p", status: undefined });
  });

  it("valida movimientos de pensión", () => {
    expect(firstMessage(CreatePensionMoveSchema.safeParse({ modulo: "m", proyecto: "p", pensionPass: "x" }))).toBe("'tipo' es requerido");
    expect(UpdatePensionMoveSchema.parse({})).toEqual({});
  });

  it("filtra módulos por tipo y estado conservando la paginación", () => {
    expect(ModuleListQuerySchema.parse({ tipos: "entrada", estado: "true", page: "2" })).toMatchObject({ tipos: ["ENTRADA"], estado: true, page: "2" });
    expect(firstMessage(ModuleListQuerySchema.safeParse({ tipo: "x" }))).toBe("'tipo' no es valido");
    expect(firstMessage(ModuleListQuerySchema.safeParse({ estado: "quizas" }))).toBe("'estado' debe ser boolean");
  });
});
