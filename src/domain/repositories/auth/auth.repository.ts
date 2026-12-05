import { UserEntity } from "../../entities/auth/user.entity";
import type {
  LocalUserList,
  LocalUserSummary,
  UserSyncMetadata,
} from "../../datasources/auth/auth.datasource";

export abstract class AuthRepository {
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
