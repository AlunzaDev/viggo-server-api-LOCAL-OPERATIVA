import { PensionListQueryInputSchema } from "../../../domain/dtos";
import type { ApiDocs } from "../../openapi/document";
import { ACCESS, defineRoute, idParams, jsonResponse as json } from "../../openapi/common";
import { PaginationSchema } from "../../openapi/parking-schemas";
import { PensionSchema } from "../../openapi/pension-schemas";
import { z } from "../../openapi/zod";

const tags = ["Pensiones"];
const pensiones = z.array(PensionSchema);
const list = z.union([
  z.strictObject({ pensiones }),
  z.strictObject({
    pensiones, items: pensiones, total: z.number().int(), page: z.number().int(), limit: z.number().int(),
    totalPages: z.number().int(), pagination: PaginationSchema,
  }),
]);

export const pensionDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({
    method: "get", path: "/api/pensiones", tags, summary: "Listar pensiones visibles",
    access: ACCESS.session, request: { query: PensionListQueryInputSchema },
    responses: { 200: json(list, "Pensiones visibles") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/pensiones/proyecto/{proyectoId}", tags,
    summary: "Listar pensiones del proyecto", access: ACCESS.session,
    request: { params: idParams("proyectoId") }, errors: [404],
    responses: { 200: json(z.strictObject({ pensiones }), "Pensiones del proyecto") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/pensiones/{id}", tags, summary: "Consultar una pensión",
    access: ACCESS.session, request: { params: idParams("id") }, errors: [404],
    responses: { 200: json(z.strictObject({ pension: PensionSchema }), "Pensión encontrada") },
  }));
};
