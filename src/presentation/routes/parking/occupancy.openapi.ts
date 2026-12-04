import type { ApiDocs } from "../../openapi/document";
import { defineRoute, jsonResponse as json, sessionWith } from "../../openapi/common";
import { z } from "../../openapi/zod";

const tags = ["Ocupación"];
const response = z.strictObject({
  generadoEn: z.number(), zonaHoraria: z.string(),
  ahora: z.strictObject({
    autosDentro: z.number().int(), tickets: z.number().int(), pensionados: z.number().int(),
    capacidad: z.number().int().nullable(), porcentaje: z.number().nullable(), lugaresLibres: z.number().int().nullable(),
  }),
  hoy: z.strictObject({
    horas: z.array(z.strictObject({ hora: z.string(), dentro: z.number().int(), entradas: z.number().int(), salidas: z.number().int() })),
  }),
  ticketsAbiertos: z.strictObject({
    total: z.number().int(), items: z.array(z.strictObject({
      id: z.string(), idBoleto: z.string(), horaInicio: z.number(), pagado: z.boolean(), monto: z.number(),
      minutosDentro: z.number().int(), olvidado: z.boolean(),
    })),
  }),
  pensionadosDentro: z.strictObject({
    total: z.number().int(), items: z.array(z.strictObject({
      pensionPassId: z.string(), idPass: z.string(), nombre: z.string(), titular: z.string().nullable(),
      pension: z.string(), desde: z.number().nullable(),
    })),
  }),
});

export const occupancyDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({
    method: "get", path: "/api/ocupacion", tags, summary: "Consultar la ocupación local",
    access: sessionWith("any", ["tickets"]), responses: { 200: json(response, "Ocupación actual") },
  }));
};
