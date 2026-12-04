import {
  CreatePensionMoveInputSchema, PensionMoveListQueryInputSchema, UpdatePensionMoveInputSchema,
} from "../../../domain/dtos";
import type { ApiDocs } from "../../openapi/document";
import { ACCESS, defineRoute, idParams, jsonBody, jsonResponse as json, sessionWith } from "../../openapi/common";
import { PaginationSchema } from "../../openapi/parking-schemas";
import { PensionMoveSchema } from "../../openapi/pension-schemas";
import { z } from "../../openapi/zod";

const tags = ["Movimientos de pensión"];
const moveAccess = sessionWith("any", ["pensionMoves"]);
const adminMoveAccess = sessionWith(["ADMIN_ROLE", "SUPER_ROLE"], ["pensionMoves"]);
const pensionMoves = z.array(PensionMoveSchema);
const move = z.strictObject({ pensionMove: PensionMoveSchema });
const list = z.union([
  z.strictObject({ pensionMoves }),
  z.strictObject({
    pensionMoves, items: pensionMoves, total: z.number().int(), page: z.number().int(), limit: z.number().int(),
    totalPages: z.number().int(), pagination: PaginationSchema,
  }),
]);

export const pensionMoveDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({
    method: "post", path: "/api/pension-moves", tags, summary: "Crear un movimiento de pensión",
    access: moveAccess, request: jsonBody(CreatePensionMoveInputSchema),
    responses: { 201: json(move, "Movimiento creado") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/pension-moves", tags, summary: "Listar movimientos de pensión",
    access: ACCESS.session, request: { query: PensionMoveListQueryInputSchema },
    responses: { 200: json(list, "Movimientos visibles") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/pension-moves/pension-pass/{pensionPassId}", tags,
    summary: "Listar movimientos de un pase", access: ACCESS.session,
    request: { params: idParams("pensionPassId") }, errors: [404],
    responses: { 200: json(z.strictObject({ pensionMoves }), "Movimientos del pase") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/pension-moves/proyecto/{proyectoId}", tags,
    summary: "Listar movimientos de un proyecto", access: ACCESS.session,
    request: { params: idParams("proyectoId") }, errors: [404],
    responses: { 200: json(z.strictObject({ pensionMoves }), "Movimientos del proyecto") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/pension-moves/{id}", tags, summary: "Consultar un movimiento",
    access: ACCESS.session, request: { params: idParams("id") }, errors: [404],
    responses: { 200: json(move, "Movimiento encontrado") },
  }));
  registry.registerPath(defineRoute({
    method: "patch", path: "/api/pension-moves/{id}", tags, summary: "Actualizar un movimiento",
    access: adminMoveAccess, request: { params: idParams("id"), ...jsonBody(UpdatePensionMoveInputSchema) },
    errors: [404], responses: { 200: json(move, "Movimiento actualizado") },
  }));
};
