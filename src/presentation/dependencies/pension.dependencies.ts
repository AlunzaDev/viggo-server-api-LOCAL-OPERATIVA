import { PensionPassAccessService } from "../../application/services/pension/pension-pass-access.service";
import { PensionPassResponseMapper } from "../../application/services/pension/pension-pass-response.mapper";
import { tokenSigner } from "../../infrastructure/auth/token-signer";
import { barrierGateway } from "./technical.dependencies";
import { buildModuloRepository, buildPensionMoveRepository, buildPensionPassRepository, buildPensionRepository, buildProyectoRepository, buildTransactionRunner } from "./repositories.dependencies";
import { PensionMoveController } from "../routes/pension/pension-move.controller";
import { PensionPassController } from "../routes/pension/pension-pass.controller";
import { PensionController } from "../routes/pension/pension.controller";
import { PensionMoveService } from "../../application/services/pension/pension-move.service";
import { PensionPassService } from "../../application/services/pension/pension-pass.service";
import { PensionService } from "../../application/services/pension/pension.service";

export const buildPensionController = (): PensionController => {
  const service = new PensionService(
    buildPensionRepository(),
    buildProyectoRepository(),
  );

  return new PensionController(service);
};

export const buildPensionPassService = (): PensionPassService => {
  const passes = buildPensionPassRepository();
  const pensions = buildPensionRepository();
  const projects = buildProyectoRepository();
  const modules = buildModuloRepository();
  const moves = buildPensionMoveRepository();
  const mapper = new PensionPassResponseMapper(pensions, projects, modules);
  const access = new PensionPassAccessService(passes, pensions, modules, moves, mapper, buildTransactionRunner(), projects, tokenSigner, barrierGateway);
  return new PensionPassService(passes, pensions, moves, mapper, access);
};

export const buildPensionPassController = (): PensionPassController => {
  const service = buildPensionPassService();

  return new PensionPassController(service);
};

export const buildPensionMoveController = (): PensionMoveController => {
  const service = new PensionMoveService(
    buildPensionMoveRepository(),
    buildPensionPassRepository(),
    buildProyectoRepository(),
    buildModuloRepository(),
  );

  return new PensionMoveController(service);
};
