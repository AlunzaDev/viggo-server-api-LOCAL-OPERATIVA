import { RemoteSupportProvider } from "../../../domain/entities/parking/remote-support.entity";
import { ModuloRepository } from "../../../domain/repositories/parking/modulo.repository";
import { ProyectoRepository } from "../../../domain/repositories/parking/proyecto.repository";
import type { RemoteSupportProviderAdapter, RemoteSupportProjectSessionProvider } from "../../../domain/ports/remote-support/remote-support-provider-adapter";

export class RemoteSupportService {
  constructor(
    private readonly moduloRepository: ModuloRepository,
    private readonly proyectoRepository: ProyectoRepository,
    private readonly meshCentral: RemoteSupportProviderAdapter & RemoteSupportProjectSessionProvider,
  ) {}

  async resolveModuleDevice(moduleId: string) {
    const adapter = await this.getAdapterForModule(moduleId);
    return adapter.resolveModuleDevice(moduleId);
  }

  async createModuleSessionUrl(moduleId: string, viewModeInput: unknown = 10) {
    const adapter = await this.getAdapterForModule(moduleId);
    return adapter.createModuleSessionUrl(moduleId, viewModeInput);
  }

  async createProjectSessionUrl(projectId: string) {
    return this.meshCentral.createProjectSessionUrl(projectId);
  }

  private async getAdapterForModule(
    moduleId: string,
  ): Promise<RemoteSupportProviderAdapter> {
    const modulo = await this.moduloRepository.findById(moduleId);
    if (!modulo) {
      throw new Error("Modulo no encontrado");
    }

    const proyecto = await this.proyectoRepository.findById(modulo.proyecto);
    const provider = (modulo.remoteSupport?.provider ||
      proyecto?.remoteSupport?.provider ||
      "MESHCENTRAL") as RemoteSupportProvider;

    if (provider === "MESHCENTRAL") {
      return this.meshCentral;
    }

    throw new Error(
      `El proveedor de soporte remoto '${provider}' aun no tiene adaptador operativo`,
    );
  }
}
