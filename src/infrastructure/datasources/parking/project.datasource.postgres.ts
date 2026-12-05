import { randomUUID } from "node:crypto";
import { PostgresDatabase } from "../../../data/postgres";
import { ProjectDatasource } from "../../../domain/datasources/parking/project.datasource";
import { CustomError } from "../../../domain/errors/custom.error";
import { ProjectEntity } from "../../../domain/entities/parking/project.entity";
import { isUuid, withPrismaErrors } from "../postgres/prisma-errors";
import {
  PROJECT_KEYS,
  projectInclude,
  toProjectEntity,
  writeProject,
  type ProjectValues,
} from "./parking.prisma-mapper";

const order = [{ createdAt: "asc" as const }, { id: "asc" as const }];

/** The project is a projection of ADMINISTRATIVO; it is written by the config sync. */
export class ProjectPostgresDatasource extends ProjectDatasource {
  private get db() {
    return PostgresDatabase.client;
  }

  async create(proyecto: Omit<ProjectEntity, "id">): Promise<ProjectEntity> {
    const id = randomUUID();
    await this.db.$transaction((tx) => writeProject(tx, id, proyecto, { create: true, replace: PROJECT_KEYS }));
    return (await this.findById(id))!;
  }

  async findById(id: string): Promise<ProjectEntity | null> {
    if (!isUuid(id)) return null;
    const row = await this.db.proyecto.findUnique({ where: { id }, include: projectInclude });
    return row ? toProjectEntity(row) : null;
  }

  async findByIdentificador(identificador: string): Promise<ProjectEntity | null> {
    const row = await this.db.proyecto.findFirst({ where: { identificador }, include: projectInclude, orderBy: order });
    return row ? toProjectEntity(row) : null;
  }

  async getAll(): Promise<ProjectEntity[]> {
    const rows = await this.db.proyecto.findMany({ include: projectInclude, orderBy: order });
    return rows.map(toProjectEntity);
  }

  async update(id: string, proyecto: ProjectValues): Promise<ProjectEntity | null> {
    if (!(await this.findById(id))) return null;
    await this.db.$transaction((tx) => writeProject(tx, id, proyecto, { create: false }));
    return this.findById(id);
  }

  async delete(id: string): Promise<ProjectEntity | null> {
    const existing = await this.findById(id);
    if (!existing) return null;
    await withPrismaErrors(() => this.db.proyecto.delete({ where: { id } }), {
      foreignKey: CustomError.conflict("El proyecto tiene modulos, pensiones o tickets locales"),
    });
    return existing;
  }
}
