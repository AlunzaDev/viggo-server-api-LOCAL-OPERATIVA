import { requiredText, z } from "../shared/zod";
import { webOperativeAppSchema } from "./web-operative-app.schema";

export const LoginTelefonoSchema = z.object({
  telefono: requiredText("'telefono' es requerido"),
  password: requiredText("'password' es requerido", { trim: false }),
  app: webOperativeAppSchema,
});

export type LoginTelefonoDto = z.infer<typeof LoginTelefonoSchema>;
