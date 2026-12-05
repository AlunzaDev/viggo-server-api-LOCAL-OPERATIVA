import {
    ModuleDatasource,
    ModuleFilters,
} from "../../../domain/datasources/parking/module.datasource";
import {
    ModuleCreateValues,
    ModuleEntity,
    ModuleUpdateValues,
} from "../../../domain/entities/parking/module.entity";
import { ModuleRepository } from "../../../domain/repositories/parking/module.repository";

export class ModuleRepositoryImpl implements ModuleRepository {
    constructor(private readonly moduleDatasource: ModuleDatasource) {}

    create(modulo: ModuleCreateValues): Promise<ModuleEntity> {
        return this.moduleDatasource.create(modulo);
    }

    findById(id: string): Promise<ModuleEntity | null> {
        return this.moduleDatasource.findById(id);
    }

    findByIdentificador(identificador: string): Promise<ModuleEntity | null> {
        return this.moduleDatasource.findByIdentificador(identificador);
    }

    getAll(): Promise<ModuleEntity[]> {
        return this.moduleDatasource.getAll();
    }

    getWithPendingDeviceBindingRequests(): Promise<ModuleEntity[]> {
        return this.moduleDatasource.getWithPendingDeviceBindingRequests();
    }

    getFiltered(filters: ModuleFilters): Promise<ModuleEntity[]> {
        return this.moduleDatasource.getFiltered(filters);
    }

    getByProject(proyectoId: string): Promise<ModuleEntity[]> {
        return this.moduleDatasource.getByProject(proyectoId);
    }

    getSubmodules(id: string) {
        return this.moduleDatasource.getSubmodules(id);
    }

    update(
        id: string,
        modulo: ModuleUpdateValues,
    ): Promise<ModuleEntity | null> {
        return this.moduleDatasource.update(id, modulo);
    }

    resetDeviceBinding(id: string): Promise<ModuleEntity | null> {
        return this.moduleDatasource.resetDeviceBinding(id);
    }

    delete(id: string): Promise<ModuleEntity | null> {
        return this.moduleDatasource.delete(id);
    }
}
