import { NextFunction, Request, Response } from "express";
import { ErrorService } from "../../helpers/error.service";
import { InstallationIdentityService } from "../../../application/services/installation/installation-identity.service";
import { LocalReportsService } from "../../../application/services/local-reports/local-reports.service";
import type { LocalReportQueryDto } from "../../../domain/dtos";

export class LocalReportsController {
  constructor(private readonly service: LocalReportsService) {}

  resolveHeartbeatProject = async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const installation = await this.service.getInstallation();
      const proyectoId = String(req.query.proyectoId ?? installation?.proyectoId ?? "").trim();
      Object.defineProperty(req, "query", {
        value: { ...req.query, proyectoId }, writable: true, configurable: true, enumerable: true,
      });
      next();
    } catch (error) {
      next(error);
    }
  };

  getSnapshot = async (req: Request, res: Response) => {
    try {
      const installationId = await InstallationIdentityService.getInstallationId();
      const installation = await this.service.getInstallation();
      const query = req.query as unknown as LocalReportQueryDto;
      const proyectoId = query.proyectoId || installation?.proyectoId || "";
      const { from, to } = query;
      const data = await this.service.getSnapshotData({ proyectoId, from, to });

      return res.status(200).json({
        mode: "direct-local-query",
        generatedAt: Date.now(),
        installation: {
          installationId,
          status: installation?.status ?? "pending",
          proyectoId: installation?.proyectoId ?? null,
          proyectoNombre: installation?.proyectoNombre ?? null,
          proyectoIdentificador: installation?.proyectoIdentificador ?? null,
        },
        range: { from, to },
        health: await this.service.getHealth(),
        ...data,
        futureEventBridge: {
          enabled: false,
          note: "Outbox/inbox queda reservado para reintentos offline; este snapshot usa consulta directa entre servicios central y local.",
        },
      });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  getHeartbeat = async (req: Request, res: Response) => {
    try {
      const installationId = await InstallationIdentityService.getInstallationId();
      const installation = await this.service.getInstallation();
      const proyectoId = String(req.query.proyectoId);

      const heartbeat = await this.service.getHeartbeatSnapshot(proyectoId);

      return res.status(200).json({
        mode: "direct-local-query",
        generatedAt: Date.now(),
        installation: {
          installationId,
          status: installation?.status ?? "pending",
          proyectoId: installation?.proyectoId ?? null,
          proyectoNombre: installation?.proyectoNombre ?? null,
          proyectoIdentificador: installation?.proyectoIdentificador ?? null,
        },
        project: heartbeat.project,
        snapshot: heartbeat.snapshot,
      });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };
}
