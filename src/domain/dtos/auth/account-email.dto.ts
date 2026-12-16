import { requiredText, z } from "../shared/zod";

export const AccountEmailInputSchema = z.object({
  correo: z.string(),
}).meta({ id: "AccountEmailInput" });

/** Forgot password and resend validation email: only the address; the cloud sends the email. */
export const AccountEmailSchema = z.object({
  correo: requiredText("'correo' es requerido", { lower: true }),
});

export type AccountEmailDto = z.infer<typeof AccountEmailSchema>;
