import { UserEntity } from "../../entities/auth/user.entity";

export type UserSyncMetadata = {
  syncSource: "administrativo" | "local";
  lastSyncedAt?: number;
  lastCloudCheckAt?: number;
};

export type LocalUserSummary = {
  id: string;
  nombre: string;
  apellido: string;
  correo: string;
  telefono: string;
  rol: UserEntity["rol"];
  estado: boolean;
  parkings: string[];
  allowedApps: UserEntity["allowedApps"];
  appPermissions: UserEntity["appPermissions"];
};

export type LocalUserList = {
  usuarios: LocalUserSummary[];
  total: number;
  page: number;
  limit: number;
};

export abstract class AuthDatasource {
  abstract findByCorreo(correo: string): Promise<UserEntity | null>;
  abstract findByTelefono(telefono: string): Promise<UserEntity | null>;
  abstract findById(id: string): Promise<UserEntity | null>;
  abstract updateBarrierBlasterHighScore(
    id: string,
    score: number,
  ): Promise<UserEntity | null>;
  abstract upsert(usuario: UserEntity): Promise<UserEntity>;
  abstract upsertFromAdministrativo(usuario: UserEntity): Promise<UserEntity>;
  abstract getSyncMetadataById(id: string): Promise<UserSyncMetadata | null>;
  abstract listLocalUsers(options: {
    page: number;
    limit: number;
    search?: string;
  }): Promise<LocalUserList>;
  abstract findLocalUserSummaryById(id: string): Promise<LocalUserSummary | null>;
}
