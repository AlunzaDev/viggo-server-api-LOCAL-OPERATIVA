import {
  CreateTicketInputSchema, LegacyTicketCommandInputSchema, TicketListQueryInputSchema, UpdateTicketInputSchema,
} from "../../../domain/dtos";
import type { ApiDocs } from "../../openapi/document";
import { ACCESS, defineRoute, idParams, jsonBody, jsonResponse as json, sessionWith } from "../../openapi/common";
import { LegacyTicketPageSchema, LegacyTicketSchema, TicketPageSchema, TicketSchema } from "../../openapi/ticket-schemas";
import { z } from "../../openapi/zod";

const tags = ["Tickets"];
const ticketAccess = sessionWith("any", ["tickets"]);
const ticket = z.strictObject({ ticket: TicketSchema });
const legacyTicket = z.strictObject({ ticket: LegacyTicketSchema });
const list = z.union([z.strictObject({ tickets: z.array(TicketSchema) }), TicketPageSchema]);
const paginationQuery = z.object({
  page: z.coerce.number().int().optional(), limit: z.coerce.number().int().optional(),
  from: z.union([z.string(), z.number()]).optional(), to: z.union([z.string(), z.number()]).optional(),
});

export const ticketDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({ method: "post", path: "/api/tickets", tags, summary: "Crear un ticket",
    access: ticketAccess, request: jsonBody(CreateTicketInputSchema), errors: [409], responses: { 201: json(ticket, "Ticket creado") },
  }));
  registry.registerPath(defineRoute({ method: "post", path: "/api/tickets/createTicket", tags,
    summary: "Crear un ticket desde el token del módulo", access: ticketAccess,
    request: jsonBody(LegacyTicketCommandInputSchema), errors: [409], responses: { 200: json(legacyTicket, "Ticket creado") },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/tickets", tags, summary: "Listar tickets",
    access: ACCESS.session, request: { query: TicketListQueryInputSchema }, responses: { 200: json(list, "Tickets visibles") },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/tickets/usuario/{usuarioId}/activo", tags,
    summary: "Consultar el ticket activo de un usuario", access: ACCESS.session,
    request: { params: idParams("usuarioId") },
    responses: { 200: json(z.strictObject({ ticket: z.union([TicketSchema, z.null()]) }), "Ticket activo") },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/tickets/userHistoryTickets", tags,
    summary: "Consultar el historial propio", access: ticketAccess, request: { query: paginationQuery },
    responses: { 200: json(LegacyTicketPageSchema, "Historial del usuario") },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/tickets/currentTicket", tags,
    summary: "Consultar el ticket propio activo", access: ticketAccess,
    responses: { 200: json(legacyTicket, "Ticket activo"), 204: { description: "Sin ticket activo" } },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/tickets/usuario/{usuarioId}", tags,
    summary: "Listar tickets de un usuario", access: ACCESS.session,
    request: { params: idParams("usuarioId"), query: TicketListQueryInputSchema }, responses: { 200: json(list, "Tickets del usuario") },
  }));
  registry.registerPath(defineRoute({ method: "post", path: "/api/tickets/killTicket", tags,
    summary: "Cerrar un ticket desde el token del módulo", access: ticketAccess,
    request: jsonBody(LegacyTicketCommandInputSchema), errors: [409], responses: { 200: json(legacyTicket, "Ticket cerrado") },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/tickets/{id}", tags, summary: "Consultar un ticket",
    access: ACCESS.session, request: { params: idParams("id") }, errors: [404], responses: { 200: json(ticket, "Ticket encontrado") },
  }));
  registry.registerPath(defineRoute({ method: "patch", path: "/api/tickets/{id}", tags, summary: "Actualizar un ticket",
    access: ticketAccess, request: { params: idParams("id"), ...jsonBody(UpdateTicketInputSchema) }, errors: [404],
    responses: { 200: json(ticket, "Ticket actualizado") },
  }));
};
