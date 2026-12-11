import { Request, Response } from "express";
import {
  canAccessProjectFromRequest,
  getAllowedProjectIdsFromRequest,
  isSuperAdminRequest,
} from "../../middlewares";
import { ErrorService } from "../../helpers/error.service";
import { listResponse } from "../../../application/services/shared/pagination-query";
import { PensionPassService } from "../../../application/services/pension/pension-pass.service";
import type { OpenBarrierWithPensionPassDto } from "../../../domain/dtos";

export class PensionPassController {
  constructor(private readonly service: PensionPassService) {}

  getPensionPasses = async (req: Request, res: Response) => {
    try {
      const allowed = getAllowedProjectIdsFromRequest(req);
      const passes = await this.service.getPensionPasses();
      const visible = isSuperAdminRequest(req)
        ? passes
        : (
            await Promise.all(
              passes.map(async (pass) =>
                allowed.includes(await this.service.getProjectIdByPensionPassId(pass.id))
                  ? pass
                  : null,
              ),
            )
          ).filter((pass): pass is (typeof passes)[number] => pass !== null);
      return res.status(200).json(listResponse(visible, req.query));
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  getPensionPassById = async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const projectId = await this.service.getProjectIdByPensionPassId(id);
      if (!canAccessProjectFromRequest(req, projectId)) {
        return ErrorService.send(res, 403, "No tienes permisos para realizar esta acción", "FORBIDDEN");
      }
      const pensionPass = await this.service.getPensionPassCardById(id);
      return res.status(200).json({ pensionPass });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  getPensionPassesByPension = async (req: Request, res: Response) => {
    try {
      const pensionId = String(req.params.pensionId);
      const projectId = await this.service.getProjectIdByPensionId(pensionId);
      if (!canAccessProjectFromRequest(req, projectId)) {
        return ErrorService.send(res, 403, "No tienes permisos para realizar esta acción", "FORBIDDEN");
      }
      const pensionPasses = await this.service.getPensionPassesByPension(pensionId);
      return res.status(200).json(listResponse(pensionPasses, req.query));
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  getPensionPassesByUser = async (req: Request, res: Response) => {
    try {
      const passes = await this.service.getPensionPassesByUser(
        String(req.params.usuarioId),
      );
      const visible = isSuperAdminRequest(req)
        ? passes
        : (
            await Promise.all(
              passes.map(async (pass) =>
                canAccessProjectFromRequest(
                  req,
                  await this.service.getProjectIdByPensionPassId(pass.id),
                )
                  ? pass
                  : null,
              ),
            )
          ).filter((pass): pass is (typeof passes)[number] => pass !== null);
      return res.status(200).json(listResponse(visible, req.query));
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  getMyPensionPasses = async (req: Request, res: Response) => {
    try {
      const usuarioId = (req as Request & { uid?: string }).uid;
      if (!usuarioId) return ErrorService.send(res, 401, "No autorizado", "UNAUTHORIZED");
      const pensionPasses = await this.service.getPensionPassCardsByUser(usuarioId);
      return res.status(200).json(listResponse(pensionPasses, req.query));
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  openBarrierWithPensionPass = async (req: Request, res: Response) => {
    try {
      const usuarioId = (req as Request & { uid?: string }).uid;
      const { moduleToken, pensionPass: pensionPassId } = req.body as OpenBarrierWithPensionPassDto;

      if (!usuarioId) return ErrorService.send(res, 401, "No autorizado", "UNAUTHORIZED");

      const projectId = await this.service.getProjectIdByPensionPassId(pensionPassId);
      if (!canAccessProjectFromRequest(req, projectId)) {
        return ErrorService.send(res, 403, "No tienes permisos para realizar esta acción", "FORBIDDEN");
      }

      const pensionMove = await this.service.openBarrierWithPensionPass(
        usuarioId,
        pensionPassId,
        moduleToken,
      );
      return res.status(200).json({ pensionMove });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  getPensionMovesByPensionPass = async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const projectId = await this.service.getProjectIdByPensionPassId(id);
      if (!canAccessProjectFromRequest(req, projectId)) {
        return ErrorService.send(res, 403, "No tienes permisos para realizar esta acción", "FORBIDDEN");
      }
      return res.status(200).json(
        await this.service.getPensionMovesByPensionPass(id, req.query),
      );
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };
}
