import { parseModuleType, type ModuleType } from "../../entities/parking/module-type.entity";
import { z } from "../shared/zod";

export const ModuleListQueryInputSchema = z.looseObject({
  proyecto: z.string().optional(),
  tipo: z.union([z.string(), z.array(z.string())]).optional(),
  tipos: z.union([z.string(), z.array(z.string())]).optional(),
  estado: z.union([z.string(), z.boolean()]).optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().optional(),
  limit: z.coerce.number().int().optional(),
}).meta({ id: "ModuloListQueryInput" });

/** Filters of the module list: parking, types (`tipos=ENTRADA,SALIDA`), state and free text. Other keys (page, limit) pass through. */
export const ModuleListQuerySchema = z.looseObject({}).transform((query, ctx) => {
  const rawTipos = query.tipos ?? query.tipo;
  const values = rawTipos === undefined ? [] : Array.isArray(rawTipos) ? rawTipos : String(rawTipos).split(",").map((item) => item.trim()).filter(Boolean);
  const tipos = values.map((value) => parseModuleType(value));
  if (tipos.some((tipo) => tipo === null)) {
    ctx.addIssue({ code: "custom", message: "'tipo' no es valido", path: ["tipo"] });
    return z.NEVER;
  }
  let estado: boolean | undefined;
  if (query.estado !== undefined) {
    const normalized = typeof query.estado === "boolean" ? String(query.estado) : String(query.estado).trim().toLowerCase();
    if (normalized !== "true" && normalized !== "false") {
      ctx.addIssue({ code: "custom", message: "'estado' debe ser boolean", path: ["estado"] });
      return z.NEVER;
    }
    estado = normalized === "true";
  }
  return {
    ...query,
    proyecto: typeof query.proyecto === "string" ? query.proyecto.trim() : undefined,
    tipos: tipos.filter((tipo): tipo is ModuleType => Boolean(tipo)),
    estado,
    search: typeof query.search === "string" ? query.search.trim() : "",
  };
});

export type ModuleListQueryDto = z.infer<typeof ModuleListQuerySchema>;
