import { z } from "../shared/zod";

export const PensionMoveListQueryInputSchema = z.looseObject({
  proyecto: z.string().optional(), tipo: z.string().optional(), search: z.string().optional(),
  page: z.coerce.number().int().optional(), limit: z.coerce.number().int().optional(),
  from: z.union([z.string(), z.number()]).optional(), to: z.union([z.string(), z.number()]).optional(),
}).meta({ id: "PensionMoveListQueryInput" });

export const PensionMoveListQuerySchema = z.looseObject({}).transform((query) => ({
  ...query,
  proyecto: typeof query.proyecto === "string" ? query.proyecto.trim() : "",
  tipo: typeof query.tipo === "string" ? query.tipo.trim().toUpperCase() : "",
  search: typeof query.search === "string" ? query.search.trim() : "",
}));

export type PensionMoveListQueryDto = z.infer<typeof PensionMoveListQuerySchema>;
