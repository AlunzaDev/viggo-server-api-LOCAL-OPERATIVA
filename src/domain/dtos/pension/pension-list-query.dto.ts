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

export const PensionListQueryInputSchema = z.looseObject({
  estado: z.union([z.string(), z.boolean()]).optional(), proyecto: z.string().optional(), search: z.string().optional(),
  page: z.coerce.number().int().optional(), limit: z.coerce.number().int().optional(),
}).meta({ id: "PensionListQueryInput" });

export const PensionListQuerySchema = z.looseObject({}).transform((query, ctx) => ({
  ...query,
  estado: parseBoolean(query.estado, ctx),
  proyecto: typeof query.proyecto === "string" ? query.proyecto.trim() : "",
  search: typeof query.search === "string" ? query.search.trim() : "",
}));

export type PensionListQueryDto = z.infer<typeof PensionListQuerySchema>;
