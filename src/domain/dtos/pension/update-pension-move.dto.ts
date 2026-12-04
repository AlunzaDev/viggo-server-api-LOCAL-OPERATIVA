import type { PensionMoveTipo } from "../../entities/pension/pension-move.entity";
import { optionalNumber, optionalText, z } from "../shared/zod";

export const UpdatePensionMoveSchema = z.object({
  modulo: optionalText,
  proyecto: optionalText,
  pensionPass: optionalText,
  tipo: z.unknown().transform((tipo) => typeof tipo === "string" ? tipo as PensionMoveTipo : undefined).optional(),
  fecha: optionalNumber,
});

export type UpdatePensionMoveDto = z.infer<typeof UpdatePensionMoveSchema>;
