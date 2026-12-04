import { OpenBarrierWithPensionPassInputSchema } from "../../../domain/dtos";
import type { ApiDocs } from "../../openapi/document";
import { ACCESS, defineRoute, idParams, jsonBody, jsonResponse as json, sessionWith } from "../../openapi/common";
import {
  PensionMovePageSchema, PensionMoveResponseSchema, PensionPassCardSchema, PensionPassSchema,
} from "../../openapi/pension-schemas";
import { z } from "../../openapi/zod";

const tags = ["Pases de pensión"];
const pensionPasses = z.strictObject({ pensionPasses: z.array(PensionPassSchema) });
const cardPasses = z.strictObject({ pensionPasses: z.array(PensionPassCardSchema) });
const paginationQuery = z.object({
  page: z.coerce.number().int().optional(), limit: z.coerce.number().int().optional(),
  from: z.union([z.string(), z.number()]).optional(), to: z.union([z.string(), z.number()]).optional(),
});

export const pensionPassDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({
    method: "get", path: "/api/pension-pass", tags, summary: "Listar pases de pensión",
    access: ACCESS.session, responses: { 200: json(pensionPasses, "Pases visibles") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/pension-pass/pension/{pensionId}", tags,
    summary: "Listar pases de una pensión", access: ACCESS.session,
    request: { params: idParams("pensionId") }, errors: [404],
    responses: { 200: json(pensionPasses, "Pases de la pensión") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/pension-pass/usuario/{usuarioId}", tags,
    summary: "Listar pases de un usuario", access: ACCESS.session,
    request: { params: idParams("usuarioId") },
    responses: { 200: json(pensionPasses, "Pases del usuario") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/pension-pass/getPensionsPassByUser", tags,
    summary: "Listar las tarjetas de pase del usuario autenticado",
    access: sessionWith("any", ["pensionPasses"]), responses: { 200: json(cardPasses, "Tarjetas del usuario") },
  }));
  registry.registerPath(defineRoute({
    method: "post", path: "/api/pension-pass/open-barrier-with-pension-pass", tags,
    summary: "Abrir la barrera con un pase de pensión", access: sessionWith("any", ["pensionPasses"]),
    request: jsonBody(OpenBarrierWithPensionPassInputSchema), errors: [404, 409],
    responses: { 200: json(z.strictObject({ pensionMove: PensionMoveResponseSchema }), "Barrera abierta") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/pension-pass/pensionMovesByPensionPass/{id}", tags,
    summary: "Listar movimientos de un pase", access: ACCESS.session,
    request: { params: idParams("id"), query: paginationQuery }, errors: [404],
    responses: { 200: json(PensionMovePageSchema, "Movimientos del pase") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/pension-pass/{id}", tags, summary: "Consultar una tarjeta de pase",
    access: ACCESS.session, request: { params: idParams("id") }, errors: [404],
    responses: { 200: json(z.strictObject({ pensionPass: PensionPassCardSchema }), "Pase encontrado") },
  }));
};
