import {
  CashCountInputSchema, CashMovementInputSchema, CashShiftListQueryInputSchema, OpenCashShiftInputSchema,
} from "../../../domain/dtos";
import type { ApiDocs } from "../../openapi/document";
import { defineRoute, idParams, jsonBody, jsonResponse as json, sessionWith } from "../../openapi/common";
import {
  CashCountSchema, CashCutSchema, CashDetailSchema, CashMovementSchema, CashPreviewSchema,
  CashShiftsSummarySchema, CashShiftSchema,
} from "../../openapi/cash-register-schemas";
import { z } from "../../openapi/zod";

const tags = ["Caja"];
const access = sessionWith("any", ["cashPayments", "payments"]);
const countBody = jsonBody(CashCountInputSchema);

export const cashRegisterDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({ method: "post", path: "/api/cash-register/shifts/open", tags,
    summary: "Abrir un turno de caja", access, request: jsonBody(OpenCashShiftInputSchema),
    responses: { 201: json(CashDetailSchema, "Turno abierto") },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/cash-register/shifts/active/{moduloId}", tags,
    summary: "Consultar el turno activo de un módulo", access, request: { params: idParams("moduloId") },
    responses: { 200: json(z.strictObject({ detail: z.union([CashDetailSchema, z.null()]) }), "Turno activo") },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/cash-register/shifts", tags,
    summary: "Listar turnos de caja", access, request: { query: CashShiftListQueryInputSchema },
    responses: { 200: json(z.union([
      z.strictObject({ total: z.number().int(), items: z.array(CashShiftSchema) }),
      z.strictObject({ total: z.number().int(), items: z.array(CashDetailSchema) }),
    ]), "Turnos") },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/cash-register/shifts/stats/summary", tags,
    summary: "Resumir turnos de caja", access, request: { query: CashShiftListQueryInputSchema },
    responses: { 200: json(CashShiftsSummarySchema, "Resumen") },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/cash-register/shifts/{shiftId}", tags,
    summary: "Consultar un turno", access, request: { params: idParams("shiftId") }, errors: [404],
    responses: { 200: json(CashDetailSchema, "Detalle del turno") },
  }));
  registry.registerPath(defineRoute({ method: "post", path: "/api/cash-register/shifts/{shiftId}/movements", tags,
    summary: "Registrar un movimiento", access,
    request: { params: idParams("shiftId"), headers: z.object({ "Idempotency-Key": z.string() }), ...jsonBody(CashMovementInputSchema) },
    errors: [404, 409], responses: { 201: json(z.strictObject({
      movement: CashMovementSchema, detail: CashDetailSchema, idempotentReplay: z.boolean().optional(),
    }), "Movimiento registrado") },
  }));
  registry.registerPath(defineRoute({ method: "post", path: "/api/cash-register/shifts/{shiftId}/counts", tags,
    summary: "Guardar un conteo", access, request: { params: idParams("shiftId"), ...countBody }, errors: [404],
    responses: { 201: json(z.strictObject({ count: CashCountSchema, preview: CashPreviewSchema }), "Conteo guardado") },
  }));
  registry.registerPath(defineRoute({ method: "get", path: "/api/cash-register/shifts/{shiftId}/cut-preview", tags,
    summary: "Previsualizar el corte", access, request: { params: idParams("shiftId") }, errors: [404],
    responses: { 200: json(z.strictObject({ preview: CashPreviewSchema }), "Corte previsto") },
  }));
  registry.registerPath(defineRoute({ method: "post", path: "/api/cash-register/shifts/{shiftId}/close", tags,
    summary: "Cerrar el turno", access, request: { params: idParams("shiftId"), ...countBody }, errors: [404],
    responses: { 200: json(z.strictObject({
      count: CashCountSchema, cut: CashCutSchema, detail: CashDetailSchema,
    }), "Turno cerrado") },
  }));
};
