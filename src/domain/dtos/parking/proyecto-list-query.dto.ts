import { z } from "../shared/zod";

const parseBoolean = (value: unknown, ctx: z.RefinementCtx) => {
  if (value === undefined) return undefined;
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "on"].includes(normalized)) return true;
    if (["false", "0", "no", "off"].includes(normalized)) return false;
  }
  ctx.addIssue({ code: "custom", message: "'estado' debe ser boolean", path: ["estado"] });
  return z.NEVER;
};

export const ProyectoListQueryInputSchema = z.looseObject({
  estado: z.union([z.string(), z.boolean()]).optional(), ciudad: z.string().optional(), search: z.string().optional(),
  page: z.coerce.number().int().optional(), limit: z.coerce.number().int().optional(),
}).meta({ id: "ProyectoListQueryInput" });

export const ProyectoListQuerySchema = z.looseObject({}).transform((query, ctx) => ({
  ...query, estado: parseBoolean(query.estado, ctx),
  ciudad: typeof query.ciudad === "string" ? query.ciudad.trim() : "",
  search: typeof query.search === "string" ? query.search.trim() : "",
}));
export type ProyectoListQueryDto = z.infer<typeof ProyectoListQuerySchema>;
