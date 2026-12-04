import type { TicketListQueryDto } from "../../dtos/parking/ticket-list-query.dto";
import { canAccessProject, type ProjectAccess } from "../../entities/auth/project-access";
import type { TicketEntity } from "../../entities/parking/ticket.entity";
import { CustomError } from "../../errors/custom.error";

/** Lowercase without accents, for the free-text search. */
const normalizeText = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{16,128}$/;

export function filterTickets(tickets: TicketEntity[], query: TicketListQueryDto, access: ProjectAccess) {
  const search = normalizeText(query.search);
  return tickets
    .filter((ticket) => canAccessProject(access, ticket.proyecto))
    .filter((ticket) => !query.proyecto || ticket.proyecto === query.proyecto)
    .filter((ticket) => !query.status || String(ticket.status ?? "").toUpperCase() === query.status)
    .filter((ticket) => query.pagado === undefined || ticket.pagado === query.pagado)
    .filter((ticket) => (query.from === undefined || ticket.horaInicio >= query.from) && (query.to === undefined || ticket.horaInicio <= query.to))
    .filter((ticket) => !search || [ticket.idBoleto, ticket.usuario, ticket.entrada, ticket.salida ?? ""]
      .some((value) => normalizeText(String(value ?? "")).includes(search)))
    .sort((a, b) => b.horaInicio - a.horaInicio);
}

export function normalizeIdempotencyKey(value?: string): string | undefined {
  const idempotencyKey = typeof value === "string" ? value.trim() : "";
  if (!idempotencyKey) return undefined;
  if (!IDEMPOTENCY_KEY_PATTERN.test(idempotencyKey)) {
    throw CustomError.badRequest(
      "'idempotencyKey' debe tener entre 16 y 128 caracteres validos",
      { idempotencyKey },
      "INVALID_IDEMPOTENCY_KEY",
    );
  }
  return idempotencyKey;
}

export function isInDateRange(value: number, from?: number, to?: number): boolean {
  if (from !== undefined && value < from) return false;
  if (to !== undefined && value > to) return false;

  return true;
}

export function assertPaidTicketForExit<T extends Pick<TicketEntity, "pagado">>(ticket: T | null | undefined): asserts ticket is T {
  if (!ticket || !ticket.pagado) {
    throw CustomError.badRequest("No cuenta con un ticket pagado para salir");
  }
}
