import { z } from "../shared/zod";

export const UpdateBarrierBlasterHighScoreInputSchema = z.object({
  score: z.number().int().min(0).max(1_000_000_000),
}).meta({ id: "UpdateBarrierBlasterHighScoreInput" });

export const UpdateBarrierBlasterHighScoreSchema = z.object({
  score: z.unknown()
    .refine((score) => typeof score === "number" && Number.isInteger(score), "El score debe ser un numero entero")
    .transform((score) => score as number)
    .refine((score) => score >= 0 && score <= 1_000_000_000, "El score debe estar entre 0 y 1000000000"),
});

export type UpdateBarrierBlasterHighScoreDto = z.infer<typeof UpdateBarrierBlasterHighScoreSchema>;
