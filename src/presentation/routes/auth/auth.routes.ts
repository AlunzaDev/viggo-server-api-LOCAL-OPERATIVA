import { Router } from "express";

import { buildAccountEmailController, buildAuthController } from "../../dependencies";
import { AccountEmailSchema, LoginCorreoSchema, LoginTelefonoSchema, UpdateBarrierBlasterHighScoreSchema } from "../../../domain/dtos";
import { AuthMiddleware, validate } from "../../middlewares";

export class AuthRoutes {
  static get routes(): Router {
    const router = Router();
    const controller = buildAuthController();

    // Temporalmente desactivado en desarrollo para no bloquear pruebas manuales.
    // Reactivar antes de producción:
    // const authRateLimit = rateLimitMiddleware({ windowMs: 15 * 60 * 1000, maxRequests: 12 });
    // router.post("/login-correo", authRateLimit, controller.loginCorreo);
    router.post("/login-correo", validate({ body: LoginCorreoSchema }), controller.loginCorreo);

    // router.post("/login-telefono", authRateLimit, controller.loginTelefono);
    router.post("/login-telefono", validate({ body: LoginTelefonoSchema }), controller.loginTelefono);

    // The cloud sends these emails and limits them per address and IP.
    const accountEmail = buildAccountEmailController();
    router.post("/forgot-password", validate({ body: AccountEmailSchema }), accountEmail.forgotPassword);
    router.post("/resend-validation-email", validate({ body: AccountEmailSchema }), accountEmail.resendValidationEmail);

    router.post("/renew", AuthMiddleware.requireAuth, controller.renewToken);
    router.patch(
      "/me/barrier-blaster-high-score",
      AuthMiddleware.requireAuth,
      validate({ body: UpdateBarrierBlasterHighScoreSchema }),
      controller.updateBarrierBlasterHighScore,
    );

    return router;
  }
}
