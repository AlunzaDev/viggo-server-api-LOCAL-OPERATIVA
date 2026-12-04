import type { ApiDocs } from "../../openapi/document";
import { ACCESS, defineRoute, jsonResponse as json } from "../../openapi/common";
import {
  DatabaseHealthResponseSchema,
  DevicesHealthSchema,
  HealthSummarySchema,
  LocalProjectHealthSchema,
} from "../../openapi/health-schemas";

const tags = ["Salud"];

export const healthDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({
    method: "get", path: "/api/health", tags, summary: "Consultar salud general",
    access: ACCESS.public, errors: [503],
    responses: { 200: json(HealthSummarySchema, "Estado general") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/health/db", tags, summary: "Consultar salud de PostgreSQL",
    access: ACCESS.public, errors: [503],
    responses: { 200: json(DatabaseHealthResponseSchema, "Estado de PostgreSQL") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/health/local-project", tags, summary: "Consultar vínculo del proyecto local",
    access: ACCESS.public, errors: [503],
    responses: { 200: json(LocalProjectHealthSchema, "Estado del proyecto local") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/health/devices", tags, summary: "Consultar salud de dispositivos",
    access: ACCESS.public, errors: [503],
    responses: { 200: json(DevicesHealthSchema, "Estado de dispositivos") },
  }));
};
