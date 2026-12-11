import type { Request, Response } from "express";
import type { UpdateStatusService } from "../../../application/services/release/update-status.service";
import { ErrorService } from "../../helpers/error.service";

export class SystemController {
  constructor(private readonly updates: UpdateStatusService) {}

  updateStatus = async (_req: Request, res: Response) => {
    try {
      return res.status(200).json(await this.updates.getStatus());
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };
}
