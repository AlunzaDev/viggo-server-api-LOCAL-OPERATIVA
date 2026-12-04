import { isUserAppAccess, isWebOperativeApp, type WebOperativeApp } from "../../constants";
import { z } from "../shared/zod";

/** The app that logs in: only the Web Operativo is accepted by this API. */
export const webOperativeAppSchema = z.unknown().transform((app, ctx): WebOperativeApp => {
  const fail = (message: string) => {
    ctx.addIssue({ code: "custom", message });
    return z.NEVER;
  };
  if (!app) return fail("'app' es requerida");
  if (!isUserAppAccess(app)) return fail("'app' contiene un valor inválido");
  if (!isWebOperativeApp(app)) return fail("Esta API solo permite el acceso desde el Web Operativo");
  return app;
});
