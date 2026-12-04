import { bcryptPlugin } from "../../config/plugins/bcrypt.plugin";
import type { PasswordHasher } from "../../domain/ports/auth/password-hasher";

export const passwordHasher: PasswordHasher = bcryptPlugin;
