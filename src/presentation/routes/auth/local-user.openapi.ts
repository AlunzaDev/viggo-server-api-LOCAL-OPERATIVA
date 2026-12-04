import { AUTH_ROLES } from "../../../domain/constants";
import { LocalUserListSchema, LocalUserSchema } from "../../openapi/auth-schemas";
import type { ApiDocs } from "../../openapi/document";
import { defineRoute, idParams, jsonResponse as json, sessionWith } from "../../openapi/common";
import { z } from "../../openapi/zod";

const tags = ["Usuarios locales"];
const access = sessionWith([AUTH_ROLES.ADMIN, AUTH_ROLES.SUPER], ["pensions", "pensionPasses"]);

export const localUserDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({
    method: "get", path: "/api/usuarios", tags, summary: "Listar usuarios locales",
    access,
    request: { query: z.object({
      page: z.coerce.number().int().min(1).optional(),
      limit: z.coerce.number().int().min(1).max(100).optional(),
      search: z.string().optional(),
    }) },
    responses: { 200: json(LocalUserListSchema, "Usuarios locales") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/usuarios/{id}", tags, summary: "Consultar usuario local",
    access, request: { params: idParams("id") }, errors: [404],
    responses: {
      200: json(z.strictObject({ usuario: LocalUserSchema }), "Usuario local"),
    },
  }));
};
