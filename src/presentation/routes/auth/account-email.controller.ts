import type { Request, Response } from "express";
import type { AccountEmailPath, CloudAccountEmailService } from "../../../application/services/auth/cloud-account-email.service";
import type { AccountEmailDto } from "../../../domain/dtos";
import { ErrorService } from "../../helpers/error.service";

export class AccountEmailController {
  constructor(private readonly cloud: CloudAccountEmailService) {}

  forgotPassword = (req: Request, res: Response) => this.forward("/api/auth/forgot-password", req, res);

  resendValidationEmail = (req: Request, res: Response) => this.forward("/api/auth/resend-validation-email", req, res);

  private async forward(path: AccountEmailPath, req: Request, res: Response) {
    try {
      const { correo } = req.body as AccountEmailDto;
      return res.status(200).json(await this.cloud.request(path, correo));
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  }
}
