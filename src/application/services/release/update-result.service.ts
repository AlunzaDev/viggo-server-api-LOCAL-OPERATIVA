import { CustomError } from "../../../domain/errors/custom.error";
import type { OperationalLogsService } from "../operational-logs/operational-logs.service";
import { describeUpdateResult, parseUpdateResult } from "./update-result";

export class UpdateResultService {
  constructor(private readonly logs: OperationalLogsService) {}

  async register(value: unknown) {
    const result = parseUpdateResult(value);
    if (!result) throw CustomError.badRequest("Resultado de actualización inválido");
    const type = `operativo_update_${result.status}`;
    if (await this.logs.hasEvent(type, "updateResultId", result.id)) return { registered: true, duplicate: true };
    await this.logs.logEvent({
      scope: "system",
      type,
      source: "system",
      message: describeUpdateResult(result),
      statusBefore: result.from,
      statusAfter: result.to,
      metadata: { updateResultId: result.id, reason: result.reason },
    });
    return { registered: true, duplicate: false };
  }
}
