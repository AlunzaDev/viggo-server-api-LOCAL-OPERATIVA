import { PaginationSchema } from "./parking-schemas";
import { z } from "./zod";

export const PensionSchema = z.strictObject({
  id: z.string(), proyecto: z.string(), nombre: z.string(),
  validez: z.array(z.strictObject({ weekDay: z.number(), from: z.array(z.number()), to: z.array(z.number()) })),
  precio: z.number(), descripcion: z.string().optional(), estado: z.boolean(),
}).meta({ id: "Pension" });

export const PensionPassSchema = z.strictObject({
  id: z.string(), usuario: z.string().nullable().optional(), name: z.string(), pension: z.string(), idPass: z.string(),
  vigent: z.boolean(), antiPassback: z.boolean(), inParking: z.boolean(), created: z.number(), from: z.number(),
  to: z.number(), estado: z.boolean(),
}).meta({ id: "PensionPass" });

export const PensionPassCardSchema = z.strictObject({
  uid: z.string(), name: z.string(),
  pension: z.strictObject({
    _id: z.string(), proyecto: z.strictObject({ _id: z.string(), nombre: z.string() }), nombre: z.string(),
  }),
  idPass: z.string(), vigent: z.boolean(), antiPassback: z.boolean(), inParking: z.boolean(), created: z.number(),
  from: z.number(), to: z.number(), estado: z.boolean(), usuario: z.string(),
}).meta({ id: "PensionPassCard" });

export const PensionMoveResponseSchema = z.strictObject({
  uid: z.string(), modulo: z.strictObject({ _id: z.string(), nombre: z.string() }), proyecto: z.string(),
  pensionPass: z.string(), tipo: z.string(), fecha: z.number(),
}).meta({ id: "PensionMoveResponse" });

export const PensionMoveSchema = z.strictObject({
  id: z.string(), modulo: z.string(), proyecto: z.string(), pensionPass: z.string(),
  tipo: z.enum(["ENTRADA", "SALIDA", "ENTRADA-PENSION", "SALIDA-PENSION"]), fecha: z.number(),
}).meta({ id: "PensionMove" });

export const PensionMovePageSchema = z.strictObject({
  pensionMoves: z.array(PensionMoveResponseSchema), items: z.array(PensionMoveResponseSchema),
  total: z.number().int(), page: z.number().int(), limit: z.number().int(), totalPages: z.number().int(),
  pagination: PaginationSchema,
});
