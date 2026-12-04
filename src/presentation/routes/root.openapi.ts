import type { ApiDocs } from "../openapi/document";
import { ACCESS, defineRoute, jsonResponse as json } from "../openapi/common";
import { z } from "../openapi/zod";

const tags = ["Sistema"];

export const rootDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({
    method: "get",
    path: "/api/ping",
    tags,
    summary: "Comprobar disponibilidad del servidor local",
    access: ACCESS.public,
    responses: {
      200: json(z.strictObject({
        service: z.literal("viggo-operativo"),
        status: z.literal("ok"),
        message: z.literal("pong"),
      }), "Servidor disponible"),
    },
  }));
  registry.registerPath(defineRoute({
    method: "get",
    path: "/api/openapi.json",
    tags,
    summary: "Obtener el documento OpenAPI",
    access: ACCESS.public,
    responses: {
      200: json(z.record(z.string(), z.unknown()).meta({
        description: "Documento OpenAPI 3.1 recursivo generado por el servidor",
      }), "Documento OpenAPI"),
    },
  }));
  registry.registerPath(defineRoute({
    method: "get",
    path: "/api/docs",
    tags,
    summary: "Abrir la referencia interactiva de la API",
    access: ACCESS.public,
    responses: {
      200: {
        description: "Página HTML de Scalar",
        content: { "text/html": { schema: z.string() } },
      },
    },
  }));
};
