import {
    MODULE_TYPE_CAPABILITIES,
    MODULE_TYPES,
    type ModuleTypeCapabilities,
} from "@alunzadev/viggo-contracts";
import type { ModuleType } from "./module-type.entity";

export { MODULE_TYPE_CAPABILITIES, type ModuleTypeCapabilities };

export const getModuleTypeCapabilities = (
    tipo: ModuleType,
): ModuleTypeCapabilities => MODULE_TYPE_CAPABILITIES[tipo];

export const getModuleTypesRequiringDeviceBinding = (): ModuleType[] =>
    MODULE_TYPES.filter(
        (tipo) => MODULE_TYPE_CAPABILITIES[tipo].requiresDeviceBinding,
    );
