import { JwtPlugin } from "../../config/plugins/jwt.plugin";
import type { TokenSigner } from "../../domain/ports/auth/token-signer";

export const tokenSigner: TokenSigner = JwtPlugin;
