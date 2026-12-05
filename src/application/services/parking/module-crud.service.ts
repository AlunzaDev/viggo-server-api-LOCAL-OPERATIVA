import { CustomError } from "../../../domain/errors/custom.error";
import { ModuleEntity, ModuleSubmodule } from "../../../domain/entities/parking/module.entity";
import { ModuleRepository } from "../../../domain/repositories/parking/module.repository";
import { ProjectRepository } from "../../../domain/repositories/parking/project.repository";
import { ModuleFilters } from "./module-device-binding.types";

/** Read-only access to module configuration synchronized from ADMINISTRATIVO. */
export class ModuleCrudService {
  constructor(
    private readonly moduleRepository: ModuleRepository,
    private readonly projectRepository: ProjectRepository,
  ) {}

  getModules(): Promise<ModuleEntity[]> {
    return this.moduleRepository.getAll();
  }

  getModulesWithPendingDeviceBindingRequests(): Promise<ModuleEntity[]> {
    return this.moduleRepository.getWithPendingDeviceBindingRequests();
  }

  async getModulesFiltered(filters: ModuleFilters): Promise<ModuleEntity[]> {
    if (filters.proyecto) {
      const proyecto = await this.projectRepository.findById(filters.proyecto);
      if (!proyecto) throw CustomError.notFound("Proyecto no encontrado");
    }
    return this.moduleRepository.getFiltered(filters);
  }

  async getModuleById(id: string): Promise<ModuleEntity> {
    const modulo = await this.moduleRepository.findById(id);
    if (!modulo) throw CustomError.notFound("Modulo no encontrado");
    return modulo;
  }

  async getModuleByIdentificador(identificador: string): Promise<ModuleEntity> {
    const modulo = await this.moduleRepository.findByIdentificador(identificador);
    if (!modulo) throw CustomError.notFound("Modulo no encontrado");
    return modulo;
  }

  async getSubmodules(id: string): Promise<ModuleSubmodule[]> {
    await this.getModuleById(id);
    const submodulos = await this.moduleRepository.getSubmodules(id);
    if (!submodulos) throw CustomError.notFound("Modulo no encontrado");
    return submodulos;
  }
}
