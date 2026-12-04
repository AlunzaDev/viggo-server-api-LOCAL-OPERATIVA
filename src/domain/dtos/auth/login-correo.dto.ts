import { requiredText, z } from "../shared/zod";
import { webOperativeAppSchema } from "./web-operative-app.schema";

export const LoginCorreoInputSchema = z.object({
  correo: z.string(),
  password: z.string(),
  app: z.literal("OPERATIVE_WEB"),
}).meta({ id: "LoginCorreoInput" });

export const LoginCorreoSchema = z.object({
  correo: requiredText("'correo' es requerido", { lower: true }),
  password: requiredText("'password' es requerido", { trim: false }),
  app: webOperativeAppSchema,
});

export type LoginCorreoDto = z.infer<typeof LoginCorreoSchema>;
