import { Request, Response } from "express";

import type { WebOperativeApp } from "../../../domain/constants";

import type { LoginCorreoDto, LoginTelefonoDto, UpdateBarrierBlasterHighScoreDto } from "../../../domain/dtos";

import { AuthService } from "../../../application/services/auth/auth.service";
import { ErrorService } from "../../helpers/error.service";

type AuthenticatedRequest = Request & {
  uid?: string;
  authApp?: WebOperativeApp;
};

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  loginCorreo = async (req: Request, res: Response) => {
    try {
      const dto = req.body as LoginCorreoDto;

      const result = await this.authService.loginCorreo(
        dto.correo,
        dto.password,
        dto.app,
      );

      return res.status(200).json(result);
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  loginTelefono = async (req: Request, res: Response) => {
    try {
      const dto = req.body as LoginTelefonoDto;

      const result = await this.authService.loginTelefono(
        dto.telefono,
        dto.password,
        dto.app,
      );

      return res.status(200).json(result);
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  renewToken = async (req: Request, res: Response) => {
    try {
      const authRequest = req as AuthenticatedRequest;

      const id = authRequest.uid;
      const app = authRequest.authApp;

      if (!id) {
        return ErrorService.send(res, 401, "No autorizado", "UNAUTHORIZED");
      }

      if (!app) {
        return ErrorService.send(res, 401, "La sesión no contiene una aplicación válida", "UNAUTHORIZED");
      }

      const result = await this.authService.renewToken(id, app);

      return res.status(200).json(result);
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  updateBarrierBlasterHighScore = async (req: Request, res: Response) => {
    try {
      const id = (req as AuthenticatedRequest).uid;
      const dto = req.body as UpdateBarrierBlasterHighScoreDto;

      if (!id) return ErrorService.send(res, 401, "No autorizado", "UNAUTHORIZED");

      const highScore = await this.authService.updateBarrierBlasterHighScore(
        id,
        dto.score,
      );
      return res.status(200).json({ barrierBlasterHighScore: highScore });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };
}
