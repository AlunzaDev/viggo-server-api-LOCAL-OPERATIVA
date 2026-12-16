import type { AdminHttpClient } from "../../../domain/ports/admin/admin-http-client";
import { CustomError } from "../../../domain/errors/custom.error";

export type AccountEmailPath = "/api/auth/forgot-password" | "/api/auth/resend-validation-email";

const CLOUD_TIMEOUT_MS = 15_000;
const OFFLINE_MESSAGE = "Sin conexión con la nube; intenta más tarde.";

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

/**
 * Users live in the cloud, so the account emails (password reset, email validation) are sent by
 * ADMINISTRATIVO: this only forwards the request and repeats its answer.
 */
export class CloudAccountEmailService {
  constructor(
    private readonly adminHttp: AdminHttpClient,
    private readonly cloudApiUrl: string,
  ) {}

  async request(path: AccountEmailPath, correo: string): Promise<{ message: string }> {
    let response: Response;
    let body: Record<string, unknown>;
    try {
      response = await this.adminHttp.request(`${this.cloudApiUrl.replace(/\/+$/, "")}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo }),
        signal: AbortSignal.timeout(CLOUD_TIMEOUT_MS),
      });
      body = (await response.json()) as Record<string, unknown>;
    } catch {
      throw CustomError.serviceUnavailable(OFFLINE_MESSAGE, undefined, "CLOUD_UNAVAILABLE");
    }
    const message = text(body?.message) ?? text(body?.error);
    if (!message) throw CustomError.serviceUnavailable(OFFLINE_MESSAGE, undefined, "CLOUD_UNAVAILABLE");
    if (!response.ok) {
      // A cloud failure is an external service error here (502), keeping its message.
      throw new CustomError(response.status >= 500 ? 502 : response.status, message, text(body.code) ?? "CLOUD_ERROR");
    }
    return { message };
  }
}
