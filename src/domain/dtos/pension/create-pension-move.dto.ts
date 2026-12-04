import type { PensionMoveTipo } from "../../entities/pension/pension-move.entity";
import { requiredText, z } from "../shared/zod";

export const CreatePensionMoveSchema = z.object({
  modulo: requiredText("'modulo' es requerido"),
  proyecto: requiredText("'proyecto' es requerido"),
  pensionPass: requiredText("'pensionPass' es requerido"),
  tipo: z.unknown()
    .refine((tipo) => typeof tipo === "string" && tipo !== "", "'tipo' es requerido")
    .transform((tipo) => tipo as PensionMoveTipo),
  fecha: z.preprocess((value) => Number(value), z.number({ error: "'fecha' es requerido" })),
});

export type CreatePensionMoveDto = z.infer<typeof CreatePensionMoveSchema>;
