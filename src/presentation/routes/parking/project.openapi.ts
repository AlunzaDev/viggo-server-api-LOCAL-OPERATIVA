import type { ApiDocs } from "../../openapi/document";
import { ACCESS, defineRoute, idParams, jsonResponse as json } from "../../openapi/common";
import { PaginationSchema, ProjectSchema } from "../../openapi/parking-schemas";
import { z } from "../../openapi/zod";
import { ProjectListQueryInputSchema } from "../../../domain/dtos";

const tags = ["Proyectos"];
const list = z.union([
  z.strictObject({ proyectos: z.array(ProjectSchema) }),
  z.strictObject({
    proyectos: z.array(ProjectSchema), items: z.array(ProjectSchema), total: z.number().int(),
    page: z.number().int(), limit: z.number().int(), totalPages: z.number().int(), pagination: PaginationSchema,
  }),
]);

export const projectDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({
    method: "get", path: "/api/proyectos", tags, summary: "Listar proyectos visibles",
    access: ACCESS.session, request: { query: ProjectListQueryInputSchema }, responses: { 200: json(list, "Proyectos visibles") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/proyectos/{id}", tags, summary: "Consultar un proyecto",
    access: ACCESS.session, request: { params: idParams("id") }, errors: [404],
    responses: { 200: json(z.strictObject({ proyecto: ProjectSchema }), "Proyecto encontrado") },
  }));
};
