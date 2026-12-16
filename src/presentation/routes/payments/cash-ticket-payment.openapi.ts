import {
  CancelCashSessionInputSchema, CashInsertionInputSchema, ResolveTicketQrInputSchema, StartCashSessionInputSchema,
} from "../../../domain/dtos";
import type { ApiDocs } from "../../openapi/document";
import { defineRoute, idParams, jsonBody, jsonResponse as json, sessionWith } from "../../openapi/common";
import { CashPaymentSessionSchema } from "../../openapi/payment-schemas";
import { TicketSchema } from "../../openapi/ticket-schemas";
import { z } from "../../openapi/zod";

const tags = ["Cobro en efectivo"];
const access = sessionWith("any", ["cashPayments", "payments"]);
const session = z.strictObject({ session: CashPaymentSessionSchema });
const idempotencyHeader = z.object({ "Idempotency-Key": z.string() });

export const cashTicketPaymentDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({ method: "post", path: "/api/cash-payments/tickets/resolve-qr", tags,
    summary: "Resolver un ticket desde su QR", access, request: jsonBody(ResolveTicketQrInputSchema), errors: [404],
    responses: { 200: json(z.strictObject({
      ticket: TicketSchema, hasActiveSession: z.boolean(), activeSession: z.union([CashPaymentSessionSchema, z.null()]),
    }), "Ticket resuelto") },
  }));
  registry.registerPath(defineRoute({ method: "post", path: "/api/cash-payments/tickets/{ticketId}/start", tags,
    summary: "Iniciar una sesión de cobro", access,
    request: { params: idParams("ticketId"), ...jsonBody(StartCashSessionInputSchema) }, errors: [404, 409],
    responses: { 201: json(session, "Sesión iniciada") },
  }));
  for (const path of ["register-pos-amount", "insert-cash"] as const) {
    registry.registerPath(defineRoute({
      method: "post", path: `/api/cash-payments/sessions/{sessionId}/${path}`, tags,
      summary: "Registrar efectivo insertado", access,
      request: { params: idParams("sessionId"), headers: idempotencyHeader, ...jsonBody(CashInsertionInputSchema) },
      errors: [404, 409], responses: { 200: json(session, "Efectivo registrado") },
    }));
  }
  registry.registerPath(defineRoute({ method: "post", path: "/api/cash-payments/sessions/{sessionId}/cancel", tags,
    summary: "Cancelar una sesión de cobro", access,
    request: { params: idParams("sessionId"), ...jsonBody(CancelCashSessionInputSchema) }, errors: [404],
    responses: { 200: json(session, "Sesión cancelada") },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/cash-payments/sessions/{sessionId}", tags,
    summary: "Consultar una sesión de cobro", access, request: { params: idParams("sessionId") }, errors: [404],
    responses: { 200: json(session, "Sesión encontrada") },
  }));
};
