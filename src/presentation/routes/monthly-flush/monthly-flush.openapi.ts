import type { ApiDocs } from "../../openapi/document";
import { defineRoute, jsonBody, jsonResponse as json, sessionWith } from "../../openapi/common";
import { FlushSummarySchema, MonthlyFlushStatusSchema } from "../../openapi/operations-schemas";
import { z } from "../../openapi/zod";

const tags = ["Depuración mensual"];
const access = sessionWith(["ADMIN_ROLE", "SUPER_ROLE"]);
const settings = z.strictObject({
  enabled: z.boolean(), partialCurrentMonthEnabled: z.boolean(), partialDays: z.array(z.number().int()),
  hour: z.union([z.string(), z.number()]), minute: z.union([z.string(), z.number()]),
}).meta({ id: "MonthlyFlushSettingsInput" });
const run = z.strictObject({ monthKey: z.string() }).meta({ id: "MonthlyFlushRunInput" });

export const monthlyFlushDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({ method: "get", path: "/api/monthly-flush/admin", tags,
    summary: "Consultar la depuración mensual", access,
    responses: { 200: json(MonthlyFlushStatusSchema, "Estado de depuración") },
  }));
  registry.registerPath(defineRoute({ method: "patch", path: "/api/monthly-flush/admin/settings", tags,
    summary: "Actualizar la programación", access, request: jsonBody(settings),
    responses: { 200: json(MonthlyFlushStatusSchema, "Programación actualizada") },
  }));
  registry.registerPath(defineRoute({ method: "post", path: "/api/monthly-flush/admin/run", tags,
    summary: "Ejecutar una depuración manual", access, request: jsonBody(run), errors: [409],
    responses: { 200: json(z.strictObject({ ok: z.literal(true), summary: FlushSummarySchema }), "Depuración completada") },
  }));
};
