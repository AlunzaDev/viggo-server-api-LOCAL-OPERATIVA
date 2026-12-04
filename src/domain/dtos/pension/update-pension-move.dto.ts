import type { PensionMoveTipo } from "../../entities/pension/pension-move.entity";
import { optionalNumber, optionalText, z } from "../shared/zod";

export const UpdatePensionMoveInputSchema = z.object({
  modulo: z.string().optional(), proyecto: z.string().optional(), pensionPass: z.string().optional(),
  tipo: z.string().optional(), fecha: z.union([z.number(), z.string()]).optional(),
}).meta({ id: "UpdatePensionMoveInput" });

export const UpdatePensionMoveSchema = z.object({
  modulo: optionalText,
  proyecto: optionalText,
  pensionPass: optionalText,
  tipo: z.unknown().transform((tipo) => typeof tipo === "string" ? tipo as PensionMoveTipo : undefined).optional(),
  fecha: optionalNumber,
});

export type UpdatePensionMoveDto = z.infer<typeof UpdatePensionMoveSchema>;
