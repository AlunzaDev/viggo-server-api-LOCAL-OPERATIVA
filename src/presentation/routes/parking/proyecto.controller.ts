import { Request, Response } from "express";
import {
  canAccessProjectFromRequest,
  getAllowedProjectIdsFromRequest,
  isSuperAdminRequest,
} from "../../middlewares";
import { ErrorService } from "../../helpers/error.service";
import { ProyectoService } from "../../../application/services/parking/proyecto.service";
import {
  buildPaginatedResponse,
  paginateArray,
  parsePaginationDateQuery,
} from "../../../application/services/shared/pagination-query";
import type { ProyectoListQueryDto } from "../../../domain/dtos";

const normalizeText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

export class ProyectoController {
  constructor(private readonly proyectoService: ProyectoService) {}

  getProyectos = async (req: Request, res: Response) => {
    try {
      const { estado, ciudad, search } = req.query as unknown as ProyectoListQueryDto;
      const shouldPaginate =
        req.query.page !== undefined || req.query.limit !== undefined;
      const { page, limit } = parsePaginationDateQuery(req.query);
      const proyectos = await this.proyectoService.getProyectos();
      const allowed = getAllowedProjectIdsFromRequest(req);
      let visible = isSuperAdminRequest(req)
        ? proyectos
        : proyectos.filter((proyecto) => allowed.includes(proyecto.id));

      if (estado !== undefined) {
        visible = visible.filter((proyecto) => proyecto.estado === estado);
      }

      if (ciudad) {
        const normalizedCity = normalizeText(ciudad);
        visible = visible.filter((proyecto) =>
          normalizeText(proyecto.ciudad).includes(normalizedCity),
        );
      }

      if (search) {
        const normalizedSearch = normalizeText(search);
        visible = visible.filter((proyecto) =>
          [
            proyecto.nombre,
            proyecto.identificador,
            proyecto.ciudad,
            proyecto.direccion ?? "",
            proyecto.descripcion ?? "",
          ].some((value) => normalizeText(String(value ?? "")).includes(normalizedSearch)),
        );
      }

      if (!shouldPaginate) {
        return res.status(200).json({ proyectos: visible });
      }

      return res.status(200).json(
        buildPaginatedResponse(
          "proyectos",
          paginateArray(visible, page, limit),
          visible.length,
          page,
          limit,
        ),
      );
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };

  getProyectoById = async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      if (!canAccessProjectFromRequest(req, id)) {
        return ErrorService.send(res, 403, "No tienes permisos para realizar esta acción", "FORBIDDEN");
      }
      const proyecto = await this.proyectoService.getProyectoById(id);
      return res.status(200).json({ proyecto });
    } catch (error) {
      return ErrorService.handleApiError(error, res);
    }
  };
}
