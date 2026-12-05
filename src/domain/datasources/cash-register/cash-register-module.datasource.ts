export type CashRegisterModuleProjection = {
  id: string;
  proyectoId: string;
  tipo: string;
  estado: boolean;
  identificador?: string;
  nombre?: string;
};

export abstract class CashRegisterModuleDatasource {
  abstract findById(moduloId: string): Promise<CashRegisterModuleProjection | null>;
}
