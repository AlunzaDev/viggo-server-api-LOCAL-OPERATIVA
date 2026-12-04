import type { ApiDocs } from "../../openapi/document";
import { ACCESS, defineRoute, idParams, jsonResponse as json } from "../../openapi/common";
import { PaginationSchema, ProyectoSchema } from "../../openapi/parking-schemas";
import { z } from "../../openapi/zod";
import { ProyectoListQueryInputSchema } from "../../../domain/dtos";

const tags = ["Proyectos"];
const list = z.union([
  z.strictObject({ proyectos: z.array(ProyectoSchema) }),
  z.strictObject({
    proyectos: z.array(ProyectoSchema), items: z.array(ProyectoSchema), total: z.number().int(),
    page: z.number().int(), limit: z.number().int(), totalPages: z.number().int(), pagination: PaginationSchema,
  }),
]);

export const proyectoDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({
    method: "get", path: "/api/proyectos", tags, summary: "Listar proyectos visibles",
    access: ACCESS.session, request: { query: ProyectoListQueryInputSchema }, responses: { 200: json(list, "Proyectos visibles") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/proyectos/{id}", tags, summary: "Consultar un proyecto",
    access: ACCESS.session, request: { params: idParams("id") }, errors: [404],
    responses: { 200: json(z.strictObject({ proyecto: ProyectoSchema }), "Proyecto encontrado") },
  }));
};
