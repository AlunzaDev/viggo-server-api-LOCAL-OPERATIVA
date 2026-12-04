import { requiredText, z } from "../shared/zod";

export const OpenBarrierWithPensionPassInputSchema = z.strictObject({
  moduleToken: z.string(), pensionPass: z.string(),
}).meta({ id: "OpenBarrierWithPensionPassInput" });

export const OpenBarrierWithPensionPassSchema = z.object({
  moduleToken: requiredText("'moduleToken' es requerido"),
  pensionPass: requiredText("'pensionPass' es requerido"),
});

export type OpenBarrierWithPensionPassDto = z.infer<typeof OpenBarrierWithPensionPassSchema>;
