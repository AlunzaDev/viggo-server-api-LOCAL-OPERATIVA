import { requiredText, z } from "../shared/zod";

export const LegacyTicketCommandInputSchema = z.looseObject({
  moduleToken: z.string(), idempotencyKey: z.string().optional(),
}).meta({ id: "LegacyTicketCommandInput" });

export const LegacyTicketCommandSchema = z.looseObject({
  moduleToken: requiredText("'moduleToken' es requerido"), idempotencyKey: z.string().optional(),
});
export type LegacyTicketCommandDto = z.infer<typeof LegacyTicketCommandSchema>;
