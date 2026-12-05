import { CustomError } from "../../../domain/errors/custom.error";
import { ModuleRepository } from "../../../domain/repositories/parking/module.repository";
import { ProjectRepository } from "../../../domain/repositories/parking/project.repository";
import { PensionMoveEntity } from "../../../domain/entities/pension/pension-move.entity";
import { PensionMoveRepository } from "../../../domain/repositories/pension/pension-move.repository";
import { PensionPassRepository } from "../../../domain/repositories/pension/pension-pass.repository";

export class PensionMoveService {
  constructor(
    private readonly pensionMoveRepository: PensionMoveRepository,
    private readonly pensionPassRepository: PensionPassRepository,
    private readonly projectRepository: ProjectRepository,
    private readonly moduleRepository: ModuleRepository,
  ) {}

  async createPensionMove(
    pensionMove: Omit<PensionMoveEntity, "id">,
  ): Promise<PensionMoveEntity> {
    const pensionPass = await this.pensionPassRepository.findById(
      pensionMove.pensionPass,
    );

    if (!pensionPass) {
      throw CustomError.badRequest("El pensionPass asociado no existe");
    }

    const proyecto = await this.projectRepository.findById(
      pensionMove.proyecto,
    );

    if (!proyecto) {
      throw CustomError.badRequest("El proyecto asociado no existe");
    }

    const modulo = await this.moduleRepository.findById(pensionMove.modulo);

    if (!modulo) {
      throw CustomError.badRequest("El modulo asociado no existe");
    }

    return this.pensionMoveRepository.create(pensionMove);
  }

  async getPensionMoves(): Promise<PensionMoveEntity[]> {
    return this.pensionMoveRepository.getAll();
  }

  async getPensionMoveById(id: string): Promise<PensionMoveEntity> {
    const pensionMove = await this.pensionMoveRepository.findById(id);

    if (!pensionMove) {
      throw CustomError.notFound("PensionMove no encontrado");
    }

    return pensionMove;
  }

  async getPensionMovesByPensionPass(
    pensionPassId: string,
  ): Promise<PensionMoveEntity[]> {
    const pensionPass =
      await this.pensionPassRepository.findById(pensionPassId);

    if (!pensionPass) {
      throw CustomError.notFound("PensionPass no encontrado");
    }

    return this.pensionMoveRepository.getByPensionPass(pensionPassId);
  }

  async getPensionMovesByProject(
    proyectoId: string,
  ): Promise<PensionMoveEntity[]> {
    const proyecto = await this.projectRepository.findById(proyectoId);

    if (!proyecto) {
      throw CustomError.notFound("Proyecto no encontrado");
    }

    return this.pensionMoveRepository.getByProject(proyectoId);
  }

  async updatePensionMove(
    id: string,
    pensionMove: Partial<Omit<PensionMoveEntity, "id">>,
  ): Promise<PensionMoveEntity> {
    const pensionMoveUpdated = await this.pensionMoveRepository.update(
      id,
      pensionMove,
    );

    if (!pensionMoveUpdated) {
      throw CustomError.notFound("PensionMove no encontrado");
    }

    return pensionMoveUpdated;
  }

  async deletePensionMove(id: string): Promise<PensionMoveEntity> {
    const pensionMoveDeleted = await this.pensionMoveRepository.delete(id);

    if (!pensionMoveDeleted) {
      throw CustomError.notFound("PensionMove no encontrado");
    }

    return pensionMoveDeleted;
  }
}
