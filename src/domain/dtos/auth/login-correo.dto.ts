import { requiredText, z } from "../shared/zod";
import { webOperativeAppSchema } from "./web-operative-app.schema";

export const LoginCorreoSchema = z.object({
  correo: requiredText("'correo' es requerido", { lower: true }),
  password: requiredText("'password' es requerido", { trim: false }),
  app: webOperativeAppSchema,
});

export type LoginCorreoDto = z.infer<typeof LoginCorreoSchema>;
