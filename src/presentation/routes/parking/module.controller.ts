import type { Request, Response } from "express";
import type { ModuleListQueryDto } from "../../../domain/dtos";
import type { ModuleEntity } from "../../../domain/entities/parking/module.entity";
import { projectAccessFromRequest } from "../../middlewares";
import { ErrorService } from "../../helpers/error.service";
import type { DeviceBindingResolution, ModuleService } from "../../../application/services/parking/module.service";
import { buildPaginatedResponse, paginateArray, parsePaginationDateQuery } from "../../../application/services/shared/pagination-query";

const serializeModule = (modulo: ModuleEntity) => ({
  id: modulo.id,
  nombre: modulo.nombre,
  proyecto: modulo.proyecto,
  tipo: modulo.tipo,
  capabilities: modulo.capabilities,
  estado: modulo.estado,
  identificador: modulo.identificador,
  ip: modulo.ip,
  mac: modulo.mac,
  ubicacion: modulo.ubicacion,
  coordinates: modulo.coordinates,
  descripcion: modulo.descripcion,
  deviceBinding: modulo.deviceBinding,
  deviceBindingRequests: modulo.deviceBindingRequests,
  deviceConnectionAudit: modulo.deviceConnectionAudit,
  deviceRuntime: modulo.deviceRuntime,
  remoteSupport: modulo.remoteSupport,
  submodulos: modulo.submodulos,
});

/** HTTP for the installation's modules; the rules and the user's scope live in ModuleService. */
export class ModuleController {
  constructor(private readonly modulos: ModuleService) {}

  /** Without `page`/`limit` the whole list; with them, a page. */
  getModules = async (req: Request, res: Response) => this.list(req, res, req.query as ModuleListQueryDto);

  getModulesByProject = async (req: Request, res: Response) =>
    this.list(req, res, { ...(req.query as ModuleListQueryDto), proyecto: String(req.params.proyectoId) });

  private async list(req: Request, res: Response, query: ModuleListQueryDto) {
    try {
      const { page, limit } = parsePaginationDateQuery(req.query);
      const modulos = (await this.modulos.listModules(query, projectAccessFromRequest(req))).map(serializeModule);
      if (req.query.page === undefined && req.query.limit === undefined) return res.status(200).json({ modulos });
      return res.status(200).json(buildPaginatedResponse("modulos", paginateArray(modulos, page, limit), modulos.length, page, limit));
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  }

  getPendingBindings = async (req: Request, res: Response) => {
    try {
      return res.status(200).json({ modulos: (await this.modulos.pendingBindings(projectAccessFromRequest(req))).map(serializeModule) });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  getModuleById = async (req: Request, res: Response) => {
    try {
      return res.status(200).json({ modulo: serializeModule(await this.modulos.getAccessibleModule(String(req.params.id), projectAccessFromRequest(req))) });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  getSubmodules = async (req: Request, res: Response) => {
    try {
      return res.status(200).json({ submodulos: await this.modulos.getAccessibleSubmodules(String(req.params.id), projectAccessFromRequest(req)) });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  getModuleByIdentificador = async (req: Request, res: Response) => {
    try {
      const modulo = await this.modulos.getAccessibleByIdentificador(String(req.params.identificador).trim(), projectAccessFromRequest(req));
      return res.status(200).json({ modulo: serializeModule(modulo) });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  resetDeviceBinding = this.resolveBinding("RESET");
  approveDeviceBindingRequest = this.resolveBinding("APPROVED");
  rejectDeviceBindingRequest = this.resolveBinding("REJECTED");
  reopenDeviceBindingRequest = this.resolveBinding("PENDING");

  resolveRemoteSupportDevice = async (req: Request, res: Response) => {
    try {
      const result = await this.modulos.resolveRemoteSupportDevice(String(req.params.id), projectAccessFromRequest(req));
      if (!result.resolved) {
        return ErrorService.send(res, 404, "Dispositivo de soporte remoto no encontrado", "NOT_FOUND", result);
      }
      return res.status(200).json(result);
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  createRemoteSupportSessionUrl = async (req: Request, res: Response) => {
    try {
      const viewMode = (req.body as Record<string, unknown> | undefined)?.viewMode;
      return res.status(200).json(await this.modulos.createRemoteSupportSessionUrl(String(req.params.id), viewMode, projectAccessFromRequest(req)));
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  createProjectRemoteSupportSessionUrl = async (req: Request, res: Response) => {
    try {
      const projectId = typeof req.body?.projectId === "string" ? req.body.projectId.trim() : "";
      return res.status(200).json(await this.modulos.createProjectRemoteSupportSessionUrl(projectId, projectAccessFromRequest(req)));
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  private resolveBinding(status: DeviceBindingResolution) {
    return async (req: Request, res: Response) => {
      try {
        const body = (req.body ?? {}) as Record<string, unknown>;
        const payload = {
          fingerprint: typeof body.fingerprint === "string" ? body.fingerprint.trim() : undefined,
          notes: typeof body.notes === "string" ? body.notes.trim() : undefined,
        };
        const modulo = await this.modulos.resolveDeviceBinding(String(req.params.id), status, payload, projectAccessFromRequest(req));
        return res.status(200).json({ modulo: serializeModule(modulo) });
      } catch (error) {
        return ErrorService.handleApiError(error, res);
      }
    };
  }
}
