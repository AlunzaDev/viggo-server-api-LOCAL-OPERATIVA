import { PensionEntity } from "../../../domain/entities/pension/pension.entity";
import { CustomError } from "../../../domain/errors/custom.error";
import { ProjectRepository } from "../../../domain/repositories/parking/project.repository";
import { PensionRepository } from "../../../domain/repositories/pension/pension.repository";

/** Read-only plan projection. ADMINISTRATIVO owns plan creation and commercial changes. */
export class PensionService {
  constructor(
    private readonly pensionRepository: PensionRepository,
    private readonly projectRepository: ProjectRepository,
  ) {}

  getPensiones(): Promise<PensionEntity[]> {
    return this.pensionRepository.getAll();
  }

  async getPensionById(id: string): Promise<PensionEntity> {
    const pension = await this.pensionRepository.findById(id);
    if (!pension) throw CustomError.notFound("Pension no encontrada");
    return pension;
  }

  async getPensionesByProject(proyectoId: string): Promise<PensionEntity[]> {
    const proyecto = await this.projectRepository.findById(proyectoId);
    if (!proyecto) throw CustomError.notFound("Proyecto no encontrado");
    return this.pensionRepository.getByProject(proyectoId);
  }
}
