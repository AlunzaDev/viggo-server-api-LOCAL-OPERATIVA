import { ModuleFilters } from "../../datasources/parking/module.datasource";
import {
    ModuleCreateValues,
    ModuleEntity,
    ModuleSubmodule,
    ModuleUpdateValues,
} from "../../entities/parking/module.entity";

export abstract class ModuleRepository {
    abstract create(modulo: ModuleCreateValues): Promise<ModuleEntity>;
    abstract findById(id: string): Promise<ModuleEntity | null>;
    abstract findByIdentificador(identificador: string): Promise<ModuleEntity | null>;
    abstract getAll(): Promise<ModuleEntity[]>;
    abstract getWithPendingDeviceBindingRequests(): Promise<ModuleEntity[]>;
    abstract getFiltered(filters: ModuleFilters): Promise<ModuleEntity[]>;
    abstract getByProject(proyectoId: string): Promise<ModuleEntity[]>;
    abstract getSubmodules(id: string): Promise<ModuleSubmodule[] | null>;
    abstract update(
        id: string,
        modulo: ModuleUpdateValues,
    ): Promise<ModuleEntity | null>;
    abstract resetDeviceBinding(id: string): Promise<ModuleEntity | null>;
    abstract delete(id: string): Promise<ModuleEntity | null>;
}
