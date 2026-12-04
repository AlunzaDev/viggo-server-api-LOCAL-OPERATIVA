import { z } from "../shared/zod";

const TRUE = ["true", "1", "yes", "on"];
const FALSE = ["false", "0", "no", "off"];

export const TicketListQueryInputSchema = z.looseObject({
  proyecto: z.string().optional(), status: z.string().optional(), pagado: z.union([z.string(), z.boolean()]).optional(),
  search: z.string().optional(), page: z.coerce.number().int().optional(), limit: z.coerce.number().int().optional(),
  from: z.union([z.string(), z.number()]).optional(), to: z.union([z.string(), z.number()]).optional(),
}).meta({ id: "TicketListQueryInput" });

/** Filters of the ticket list: parking, status, paid (`true/false/1/0/yes/no/on/off`) and free text. Other keys (page, limit, period) pass through. */
export const TicketListQuerySchema = z.looseObject({}).transform((query, ctx) => {
  let pagado: boolean | undefined;
  if (query.pagado !== undefined) {
    const value = typeof query.pagado === "boolean" ? String(query.pagado) : typeof query.pagado === "string" ? query.pagado.trim().toLowerCase() : "";
    if (TRUE.includes(value)) pagado = true;
    else if (FALSE.includes(value)) pagado = false;
    else {
      ctx.addIssue({ code: "custom", message: "'pagado' debe ser boolean", path: ["pagado"] });
      return z.NEVER;
    }
  }
  return {
    ...query,
    proyecto: typeof query.proyecto === "string" ? query.proyecto.trim() : "",
    status: typeof query.status === "string" ? query.status.trim().toUpperCase() : "",
    pagado,
    search: typeof query.search === "string" ? query.search.trim() : "",
  };
});

export type TicketListQueryDto = z.infer<typeof TicketListQuerySchema> & { from?: number; to?: number };
