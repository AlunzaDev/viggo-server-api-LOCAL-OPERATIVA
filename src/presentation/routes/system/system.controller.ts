import type { Request, Response } from "express";
import type { UpdateStatusService } from "../../../application/services/release/update-status.service";
import { ErrorService } from "../../helpers/error.service";
import type { UpdateResultService } from "../../../application/services/release/update-result.service";

export class SystemController {
  constructor(
    private readonly updates: UpdateStatusService,
    private readonly results?: UpdateResultService,
  ) {}

  updateStatus = async (_req: Request, res: Response) => {
    try {
      return res.status(200).json(await this.updates.getStatus());
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  updateResult = async (req: Request, res: Response) => {
    try {
      if (!this.results) throw new Error("Servicio de resultados no configurado");
      return res.status(200).json(await this.results.register(req.body));
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };
}
