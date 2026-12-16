import { Router } from "express";

import { buildAccountEmailController, buildAuthController } from "../../dependencies";
import { AccountEmailSchema, LoginCorreoSchema, LoginTelefonoSchema, UpdateBarrierBlasterHighScoreSchema } from "../../../domain/dtos";
import { AuthMiddleware, loginAttemptLimiter, validate } from "../../middlewares";
import { envs } from "../../../config/plugins/envs.plugin";

export class AuthRoutes {
  static get routes(): Router {
    const router = Router();
    const controller = buildAuthController();

    const loginLimitOptions = {
      windowMs: envs.AUTH_LOGIN_WINDOW_MS,
      maxFailuresPerAccount: envs.AUTH_LOGIN_MAX_FAILURES,
      maxFailuresPerIp: envs.AUTH_LOGIN_IP_MAX_FAILURES,
    };

    router.post(
      "/login-correo",
      loginAttemptLimiter({ ...loginLimitOptions, accountField: "correo" }),
      validate({ body: LoginCorreoSchema }),
      controller.loginCorreo,
    );

    router.post(
      "/login-telefono",
      loginAttemptLimiter({ ...loginLimitOptions, accountField: "telefono" }),
      validate({ body: LoginTelefonoSchema }),
      controller.loginTelefono,
    );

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
