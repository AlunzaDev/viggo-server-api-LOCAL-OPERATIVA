import {
  assertPensionPassage,
  assertPensionPassUsable,
  isPensionPassExpired,
  validatePensionPassSchedule,
} from "../../../domain/policies/pension/pension-access-policy";
import type { TokenSigner } from "../../../domain/ports/auth/token-signer";
import type { BarrierGateway } from "../../../domain/ports/parking/device-gateway";
import { DEFAULT_TIME_ZONE } from "../../../domain/entities/parking/time-zone";
import { ProyectoRepository } from "../../../domain/repositories/parking/proyecto.repository";
import { PensionEntity } from "../../../domain/entities/pension/pension.entity";
import { TransactionRunner, type TransactionContext } from "../../../domain/datasources/system/transaction";
import type { PensionPassageTipo } from "../../../domain/entities/pension/pension-move.entity";
import { PensionPassEntity } from "../../../domain/entities/pension/pension-pass.entity";
import { CustomError } from "../../../domain/errors/custom.error";
import { ModuloRepository } from "../../../domain/repositories/parking/modulo.repository";
import { PensionMoveRepository } from "../../../domain/repositories/pension/pension-move.repository";
import { PensionPassRepository } from "../../../domain/repositories/pension/pension-pass.repository";
import { PensionRepository } from "../../../domain/repositories/pension/pension.repository";
import {
  PensionMoveResponse,
  PensionPassResponseMapper,
} from "./pension-pass-response.mapper";

export class PensionPassAccessService {
  constructor(
    private readonly pensionPassRepository: PensionPassRepository,
    private readonly pensionRepository: PensionRepository,
    private readonly moduloRepository: ModuloRepository,
    private readonly pensionMoveRepository: PensionMoveRepository,
    private readonly responseMapper: PensionPassResponseMapper,
    private readonly transactions: TransactionRunner,
    private readonly proyectoRepository: ProyectoRepository,
    private readonly tokenSigner: TokenSigner,
    private readonly barriers: BarrierGateway,
  ) {}

  /**
   * `beforeOpen` runs inside the passage transaction, after the move is recorded and before the
   * barrier opens: whatever it stores commits only if the barrier opened (e.g. a command receipt).
   */
  async openBarrierWithPensionPass(
    usuarioId: string,
    pensionPassId: string,
    moduleToken: string,
    options: { beforeOpen?: (move: PensionMoveResponse, tx: TransactionContext) => Promise<void> } = {},
  ): Promise<PensionMoveResponse> {
    const pensionPass = await this.getValidPensionPass(pensionPassId, usuarioId);
    const pension = await this.getValidPension(pensionPass.pension);
    const modulo = await this.getValidModulo(moduleToken, pension.proyecto);

    const tipo = modulo.tipo as PensionPassageTipo;
    // Fast feedback; registerPassage checks again against the locked, current state.
    assertPensionPassage(pensionPass.inParking, tipo);
    const proyecto = await this.proyectoRepository.findById(pension.proyecto);
    validatePensionPassSchedule(pension, proyecto?.zonaHoraria ?? DEFAULT_TIME_ZONE, Date.now());

    // The passage is recorded only if the barrier opens; a second simultaneous read of
    // the same pass waits and then fails anti-passback instead of flipping the state back.
    return this.transactions.run(async (tx) => {
      const move = await this.pensionMoveRepository.registerPassage(
        {
          pensionPassId: pensionPass.id,
          moduloId: modulo.id,
          proyectoId: pension.proyecto,
          tipo,
          fecha: Date.now(),
        },
        tx,
      );
      const response = await this.responseMapper.toPensionMoveResponse(move, modulo.nombre);
      await options.beforeOpen?.(response, tx);
      await this.barriers.openBarrier(modulo.id);
      return response;
    });
  }

  private async getValidPensionPass(
    pensionPassId: string,
    usuarioId: string,
  ): Promise<PensionPassEntity> {
    const pensionPass = await this.pensionPassRepository.findById(pensionPassId);

    if (!pensionPass) {
      throw CustomError.notFound("PensionPass no encontrado");
    }

    assertPensionPassUsable(pensionPass, usuarioId);

    if (pensionPass.to !== -1 && isPensionPassExpired(pensionPass.to, Date.now())) {
      await this.pensionPassRepository.update(pensionPass.id, {
        vigent: false,
        from: -1,
        to: -1,
      });
      throw CustomError.badRequest(
        "La pension expiro. Renuevala para volver a usarla.",
        { pensionPassId: pensionPass.id },
        "PENSION_PASS_EXPIRED",
      );
    }

    return pensionPass;
  }

  private async getValidPension(pensionId: string): Promise<PensionEntity> {
    const pension = await this.pensionRepository.findById(pensionId);

    if (!pension) {
      throw CustomError.badRequest("La pension asociada no existe");
    }

    if (!pension.estado) {
      throw CustomError.badRequest("La pension se encuentra inhabilitada");
    }

    return pension;
  }

  private async getValidModulo(moduleToken: string, proyectoId: string) {
    const moduloId = await this.getModuloIdFromToken(moduleToken);
    const modulo = await this.moduloRepository.findById(moduloId);

    if (!modulo) {
      throw CustomError.badRequest("El modulo no existe");
    }

    if (modulo.proyecto !== proyectoId) {
      throw CustomError.badRequest(
        "El modulo no pertenece al proyecto de la pension",
      );
    }

    if (modulo.tipo === "POS") {
      throw CustomError.badRequest("El modulo no es de entrada o salida");
    }

    return modulo;
  }

  private async getModuloIdFromToken(moduleToken: string): Promise<string> {
    const payload = await this.tokenSigner.validateToken(moduleToken);

    if (!payload || typeof payload !== "object") {
      throw CustomError.badRequest("El token del modulo es invalido");
    }

    const moduloId =
      "id" in payload
        ? String(payload.id)
        : "uid" in payload
          ? String(payload.uid)
          : "";

    if (!moduloId) {
      throw CustomError.badRequest("El token del modulo es invalido");
    }

    return moduloId;
  }
}
