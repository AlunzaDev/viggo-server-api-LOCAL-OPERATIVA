import { LocalReportQueryInputSchema } from "../../../domain/dtos";
import type { ApiDocs } from "../../openapi/document";
import { ACCESS, defineRoute, jsonResponse as json } from "../../openapi/common";
import { z } from "../../openapi/zod";

const tags = ["Reportes locales"];
const query = LocalReportQueryInputSchema;
const installation = z.strictObject({
  installationId: z.string(), status: z.string(), proyectoId: z.string().nullable(),
  proyectoNombre: z.string().nullable(), proyectoIdentificador: z.string().nullable(),
});
const operationalRecord = z.record(z.string(), z.unknown()).meta({
  description: "Proyección operativa anidada; sus claves dependen de los datos locales agregados.",
});

export const localReportsDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({ method: "get", path: "/api/local-reports/snapshot", tags,
    summary: "Obtener el snapshot operativo local", access: ACCESS.sync, request: { query },
    responses: { 200: json(z.strictObject({
      mode: z.literal("direct-local-query"), generatedAt: z.number(), installation,
      range: z.strictObject({ from: z.number(), to: z.number() }), health: operationalRecord,
      summary: operationalRecord, openShifts: z.array(operationalRecord),
      recent: z.strictObject({
        tickets: z.array(operationalRecord), cashSessions: z.array(operationalRecord), cashMovements: z.array(operationalRecord),
      }),
      futureEventBridge: z.strictObject({ enabled: z.literal(false), note: z.string() }),
    }), "Snapshot local") },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/local-reports/heartbeat", tags,
    summary: "Obtener el heartbeat local", access: ACCESS.sync, request: { query },
    responses: { 200: json(z.strictObject({
      mode: z.literal("direct-local-query"), generatedAt: z.number(), installation,
      project: z.strictObject({ id: z.string(), nombre: z.string(), identificador: z.string() }),
      snapshot: operationalRecord,
    }), "Heartbeat local") },
  }));
};
