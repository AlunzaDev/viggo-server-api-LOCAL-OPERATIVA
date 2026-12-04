import type { ApiDocs } from "../../openapi/document";
import { defineRoute, idParams, jsonResponse as json, sessionWith } from "../../openapi/common";
import { PaymentPageSchema, PaymentSchema } from "../../openapi/payment-schemas";
import { z } from "../../openapi/zod";

const tags = ["Pagos"];
const access = sessionWith("any", ["payments"]);
const query = z.object({
  page: z.coerce.number().int().optional(), limit: z.coerce.number().int().optional(),
  type: z.enum(["ticket", "pension", "renewal"]).optional(),
  status: z.enum(["succeeded", "pending", "failed", "refunded"]).optional(), search: z.string().optional(),
  from: z.union([z.string(), z.number()]).optional(), to: z.union([z.string(), z.number()]).optional(),
});

export const paymentHistoryDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({
    method: "get", path: "/api/payments/history", tags, summary: "Consultar el historial de pagos",
    access, request: { query }, responses: { 200: json(PaymentPageSchema, "Historial de pagos") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/payments/history/{paymentId}", tags, summary: "Consultar un pago",
    access, request: { params: idParams("paymentId") }, errors: [404],
    responses: { 200: json(z.strictObject({ payment: PaymentSchema }), "Pago encontrado") },
  }));
};
