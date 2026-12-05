import { ProjectEntity } from "../../../domain/entities/parking/project.entity";
import { CustomError } from "../../../domain/errors/custom.error";
import { ProjectRepository } from "../../../domain/repositories/parking/project.repository";

/** Read-only local projection. ADMINISTRATIVO owns project creation and updates. */
export class ProjectService {
  constructor(private readonly projectRepository: ProjectRepository) {}

  getProjects(): Promise<ProjectEntity[]> {
    return this.projectRepository.getAll();
  }

  async getProjectById(id: string): Promise<ProjectEntity> {
    const proyecto = await this.projectRepository.findById(id);
    if (!proyecto) throw CustomError.notFound("Proyecto no encontrado");
    return proyecto;
  }
}
