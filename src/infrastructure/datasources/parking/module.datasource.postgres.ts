import { randomUUID } from "node:crypto";
import { PostgresDatabase } from "../../../data/postgres";
import type { ModuloTipo as PrismaModuleType, Prisma } from "../../../generated/prisma/client";
import { ModuleDatasource, type ModuleFilters } from "../../../domain/datasources/parking/module.datasource";
import { CustomError } from "../../../domain/errors/custom.error";
import {
  ModuleEntity,
  type ModuleCreateValues,
  type ModuleSubmodule,
  type ModuleUpdateValues,
} from "../../../domain/entities/parking/module.entity";
import { isUuid, withPrismaErrors } from "../postgres/prisma-errors";
import { MODULE_KEYS, moduleInclude, toModuleEntity, writeModule } from "./parking.prisma-mapper";

const order = [{ createdAt: "asc" as const }, { id: "asc" as const }];

/**
 * Module configuration is a projection of ADMINISTRATIVO; the device state
 * (binding, requests, connection audit, runtime) is owned by this server.
 */
export class ModulePostgresDatasource extends ModuleDatasource {
  private get db() {
    return PostgresDatabase.client;
  }

  private async findMany(where: Prisma.ModuloWhereInput): Promise<ModuleEntity[]> {
    const rows = await this.db.modulo.findMany({ where, include: moduleInclude, orderBy: order });
    return rows.map(toModuleEntity);
  }

  async create(modulo: ModuleCreateValues): Promise<ModuleEntity> {
    const id = randomUUID();
    await withPrismaErrors(
      () => this.db.$transaction((tx) => writeModule(tx, id, modulo, { create: true, replace: MODULE_KEYS })),
      { foreignKey: CustomError.badRequest("El proyecto del modulo no existe") },
    );
    return (await this.findById(id))!;
  }

  async findById(id: string): Promise<ModuleEntity | null> {
    if (!isUuid(id)) return null;
    const row = await this.db.modulo.findUnique({ where: { id }, include: moduleInclude });
    return row ? toModuleEntity(row) : null;
  }

  async findByIdentificador(identificador: string): Promise<ModuleEntity | null> {
    const row = await this.db.modulo.findFirst({ where: { identificador }, include: moduleInclude, orderBy: order });
    return row ? toModuleEntity(row) : null;
  }

  getAll(): Promise<ModuleEntity[]> {
    return this.findMany({});
  }

  getWithPendingDeviceBindingRequests(): Promise<ModuleEntity[]> {
    return this.findMany({ bindingRequests: { some: { status: "PENDING" } } });
  }

  getFiltered(filters: ModuleFilters): Promise<ModuleEntity[]> {
    if (filters.proyecto !== undefined && !isUuid(filters.proyecto)) return Promise.resolve([]);
    const proyectos = filters.proyectos?.filter(isUuid);
    if (proyectos && !proyectos.length) return Promise.resolve([]);
    return this.findMany({
      AND: [
        filters.proyecto ? { proyectoId: filters.proyecto } : {},
        proyectos ? { proyectoId: { in: proyectos } } : {},
      ],
      ...(filters.tipos?.length ? { tipo: { in: filters.tipos as PrismaModuleType[] } } : {}),
      ...(typeof filters.estado === "boolean" ? { estado: filters.estado } : {}),
    });
  }

  getByProject(proyectoId: string): Promise<ModuleEntity[]> {
    if (!isUuid(proyectoId)) return Promise.resolve([]);
    return this.findMany({ proyectoId });
  }

  async getSubmodules(id: string): Promise<ModuleSubmodule[] | null> {
    const modulo = await this.findById(id);
    return modulo ? modulo.submodulos : null;
  }

  async update(id: string, modulo: ModuleUpdateValues): Promise<ModuleEntity | null> {
    if (!isUuid(id) || !(await this.db.modulo.count({ where: { id } }))) return null;
    await withPrismaErrors(
      () => this.db.$transaction((tx) => writeModule(tx, id, modulo, { create: false })),
      { foreignKey: CustomError.badRequest("El proyecto del modulo no existe") },
    );
    return this.findById(id);
  }

  async resetDeviceBinding(id: string): Promise<ModuleEntity | null> {
    if (!isUuid(id)) return null;
    await this.db.moduloDeviceBinding.deleteMany({ where: { moduloId: id } });
    return this.findById(id);
  }

  async delete(id: string): Promise<ModuleEntity | null> {
    const existing = await this.findById(id);
    if (!existing) return null;
    await withPrismaErrors(() => this.db.modulo.delete({ where: { id } }), {
      foreignKey: CustomError.conflict("El modulo tiene tickets, turnos o movimientos locales"),
    });
    return existing;
  }
}
