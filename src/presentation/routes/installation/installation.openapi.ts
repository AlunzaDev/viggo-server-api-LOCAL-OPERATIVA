import type { ApiDocs } from "../../openapi/document";
import { defineRoute, jsonBody, jsonResponse as json, ACCESS, sessionWith } from "../../openapi/common";
import {
  InstallationLinkInputSchema,
  InstallationPreviewInputSchema,
  InstallationProjectPreviewSchema,
  InstallationResetInputSchema,
  InstallationResponseSchema,
} from "../../openapi/installation-schemas";
import { z } from "../../openapi/zod";

const tags = ["Instalación"];

export const installationDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({
    method: "get", path: "/api/installation/status", tags, summary: "Consultar la vinculación local",
    access: ACCESS.public, responses: { 200: json(InstallationResponseSchema, "Estado de la instalación") },
  }));
  registry.registerPath(defineRoute({
    method: "post", path: "/api/installation/link-preview", tags, summary: "Previsualizar el proyecto del token",
    access: ACCESS.public, request: jsonBody(InstallationPreviewInputSchema), errors: [502, 503],
    responses: { 200: json(z.strictObject({ proyecto: InstallationProjectPreviewSchema.nullable() }), "Proyecto encontrado") },
  }));
  registry.registerPath(defineRoute({
    method: "post", path: "/api/installation/project-request", tags, summary: "Solicitar vinculación con un proyecto",
    access: ACCESS.public, request: jsonBody(InstallationLinkInputSchema), errors: [502, 503],
    responses: { 202: json(InstallationResponseSchema, "Solicitud registrada") },
  }));
  registry.registerPath(defineRoute({
    method: "post", path: "/api/installation/reset", tags, summary: "Desvincular la instalación",
    access: sessionWith(["SUPER_ROLE"]), request: jsonBody(InstallationResetInputSchema), errors: [409],
    responses: { 200: json(InstallationResponseSchema, "Instalación desvinculada") },
  }));
};
