import type { ApiDocs } from "../../openapi/document";
import { ACCESS, defineRoute, idParams, jsonResponse as json } from "../../openapi/common";
import { DeviceSetupModuloSchema, DeviceSetupProyectoSchema } from "../../openapi/parking-schemas";
import { z } from "../../openapi/zod";

const tags = ["Configuración de dispositivos"];
const modules = z.strictObject({ modulos: z.array(DeviceSetupModuloSchema) });

export const deviceSetupDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({
    method: "get", path: "/api/device-setup/catalogs", tags, summary: "Listar catálogos para vincular un dispositivo",
    access: ACCESS.public,
    responses: { 200: json(modules.extend({ proyectos: z.array(DeviceSetupProyectoSchema) }), "Catálogos disponibles") },
  }));
  registry.registerPath(defineRoute({
    method: "get", path: "/api/device-setup/proyectos/{projectId}/modulos", tags,
    summary: "Listar módulos vinculables del proyecto", access: ACCESS.public,
    request: { params: idParams("projectId") }, responses: { 200: json(modules, "Módulos vinculables") },
  }));
};
