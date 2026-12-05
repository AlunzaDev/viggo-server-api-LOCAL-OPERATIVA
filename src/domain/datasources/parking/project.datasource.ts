import { ProjectEntity } from "../../entities/parking/project.entity";

export abstract class ProjectDatasource {
    abstract create(proyecto: Omit<ProjectEntity, "id">): Promise<ProjectEntity>;
    abstract findById(id: string): Promise<ProjectEntity | null>;
    abstract findByIdentificador(identificador: string): Promise<ProjectEntity | null>;
    abstract getAll(): Promise<ProjectEntity[]>;
    abstract update(
        id: string,
        proyecto: Partial<Omit<ProjectEntity, "id">>,
    ): Promise<ProjectEntity | null>;
    abstract delete(id: string): Promise<ProjectEntity | null>;
}