import { passwordHasher } from "../../infrastructure/auth/password-hasher";
import { tokenSigner } from "../../infrastructure/auth/token-signer";
import { adminHttpClient } from "../../infrastructure/admin/admin-http-client";
import { buildAuthRepository, buildPermissionProfileRepository } from "./repositories.dependencies";

import { AuthController } from "../routes/auth/auth.controller";
import { LocalUserController } from "../routes/auth/local-user.controller";
import { AuthService } from "../../application/services/auth/auth.service";

export const buildAuthController = (): AuthController => {
  const authRepository = buildAuthRepository();

  const permissionProfileRepository = buildPermissionProfileRepository();

  const authService = new AuthService(
    authRepository,
    permissionProfileRepository,
    passwordHasher,
    tokenSigner,
    adminHttpClient,
  );

  return new AuthController(authService);
};

export const buildLocalUserController = (): LocalUserController =>
  new LocalUserController(buildAuthRepository());
