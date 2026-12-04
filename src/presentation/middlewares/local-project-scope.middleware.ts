import { ErrorService } from "../helpers/error.service";
import { NextFunction, Request, Response } from "express";

import { LocalInstallationService } from "../../application/services/installation/local-installation.service";

export type LocalProjectScopedRequest = Request & {
  localProjectId?: string;
};

const PROJECT_FIELDS = ["proyecto", "proyectoId", "projectId"] as const;

const getExplicitProjectIds = (req: Request): string[] => {
  const sources: unknown[] = [req.query, req.body];
  const ids: string[] = [];

  for (const source of sources) {
    if (!source || typeof source !== "object" || Array.isArray(source)) continue;

    const record = source as Record<string, unknown>;
    for (const field of PROJECT_FIELDS) {
      const value = record[field];
      if (typeof value === "string" && value.trim()) ids.push(value.trim());
    }
  }

  return ids;
};

export class LocalProjectScopeMiddleware {
  constructor(private readonly installations: LocalInstallationService) {}

  requireLinkedProject = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const installation = await this.installations.findDefault();
      const localProjectId = String(installation?.proyectoId ?? "").trim();

      if (installation?.status !== "linked" || !localProjectId) {
        return ErrorService.send(res, 503, "La instalacion operativa no esta vinculada a un proyecto", "LOCAL_PROJECT_NOT_LINKED");
      }

      const conflictingProjectId = getExplicitProjectIds(req).find(
        (projectId) => projectId !== localProjectId,
      );

      if (conflictingProjectId) {
        return ErrorService.send(res, 403, "El proyecto solicitado no pertenece a esta instalacion", "LOCAL_PROJECT_SCOPE_VIOLATION");
      }

      (req as LocalProjectScopedRequest).localProjectId = localProjectId;
      return next();
    } catch (_error) {
      return ErrorService.send(res, 503, "No fue posible validar el proyecto de la instalacion", "LOCAL_PROJECT_SCOPE_UNAVAILABLE");
    }
  };
}
