import type { ApiDocs } from "../../openapi/document";
import { ACCESS, defineRoute, jsonBody, jsonResponse as json, sessionWith } from "../../openapi/common";
import { FeeSchema, ParkingRateSchema } from "../../openapi/ticket-schemas";
import { z } from "../../openapi/zod";

const tags = ["Tarifa"];
const editAccess = sessionWith("any", ["tickets"]);
const numericInput = z.union([z.number(), z.string()]);
const rateInput = z.strictObject({
  toleranceMinutes: numericInput, firstBlockMinutes: numericInput, firstBlockPrice: numericInput,
  fractionMinutes: numericInput, fractionPrice: numericInput, dailyMax: numericInput.nullable().optional(),
}).meta({ id: "ParkingRateInput" });
const saveInput = rateInput.extend({
  expectedVersion: numericInput.optional()
    .meta({ description: "Versión leída antes de editar (0 si no había tarifa). Si ya se guardó otra responde 409 CONCURRENT_UPDATE" }),
}).meta({ id: "ParkingRateSaveInput" });
const simulateInput = z.strictObject({
  minutes: numericInput, rules: rateInput.optional(),
}).meta({ id: "ParkingRateSimulationInput" });
const current = z.strictObject({ tarifa: ParkingRateSchema.nullable(), configurada: z.boolean(), descripcion: z.string() });

export const parkingRateDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({ method: "get", path: "/api/tarifa", tags, summary: "Consultar la tarifa vigente",
    access: ACCESS.session, responses: { 200: json(current, "Tarifa vigente") },
  }));
  registry.registerPath(defineRoute({ method: "put", path: "/api/tarifa", tags, summary: "Guardar una versión de tarifa",
    access: { ...editAccess, level: "full" }, request: jsonBody(saveInput), errors: [409], responses: { 200: json(current, "Tarifa guardada") },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/tarifa/historial", tags,
    summary: "Consultar el historial de tarifas", access: editAccess,
    responses: { 200: json(z.strictObject({
      total: z.number().int(),
      items: z.array(ParkingRateSchema.extend({ descripcion: z.string() })),
    }), "Historial de tarifas") },
  }));
  registry.registerPath(defineRoute({ method: "post", path: "/api/tarifa/simular", tags, summary: "Simular una tarifa",
    access: ACCESS.session, request: jsonBody(simulateInput), responses: { 200: json(FeeSchema, "Importe simulado") },
  }));
};
