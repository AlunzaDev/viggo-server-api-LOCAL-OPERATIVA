import { CustomError } from "../../errors/custom.error";
import { localClock } from "../../entities/parking/time-zone";
import type { PensionEntity } from "../../entities/pension/pension.entity";
import type { PensionPassEntity } from "../../entities/pension/pension-pass.entity";
import type { PensionPassageTipo } from "../../entities/pension/pension-move.entity";

/**
 * Anti-passback: a pass can only enter when it is outside and only exit when it is inside.
 * Throws the error shown to the user otherwise.
 */
export const assertPensionPassage = (inParking: boolean, tipo: PensionPassageTipo): void => {
    if (inParking && tipo === "ENTRADA") {
        throw CustomError.badRequest(
            "La ultima vez uso su pension sin marcar salida, consulte al proveedor",
            undefined,
            "PENSION_PASSBACK_ENTRY",
        );
    }

    if (!inParking && tipo === "SALIDA") {
        throw CustomError.badRequest(
            "No ha marcado entrada al estacionamiento, consulte al proveedor",
            undefined,
            "PENSION_PASSBACK_EXIT",
        );
    }
};

/** The schedule is in the parking's local time, not the server's. */
export function validatePensionPassSchedule(pension: Pick<PensionEntity, "validez">, timeZone: string, now: number): void {
  const clock = localClock(now, timeZone);
  const validez = pension.validez.find((item) => item.weekDay === clock.weekDay);

  if (!validez) {
    throw CustomError.badRequest("No hay horario configurado para este dia");
  }

  const currentMinutes = clock.minutes;
  const fromMinutes = (validez.from[0] ?? 0) * 60 + (validez.from[1] ?? 0);
  const toMinutes = (validez.to[0] ?? 0) * 60 + (validez.to[1] ?? 0);

  if (currentMinutes < fromMinutes || currentMinutes > toMinutes) {
    throw CustomError.badRequest("Se encuentra fuera del rango de horas");
  }
}

export function assertPensionPassUsable(pensionPass: Pick<PensionPassEntity, "usuario" | "estado" | "vigent">, usuarioId: string): void {
  if (pensionPass.usuario && pensionPass.usuario !== usuarioId) {
    throw CustomError.unauthorized("La pension no pertenece al usuario");
  }

  if (!pensionPass.estado || !pensionPass.vigent) {
    throw CustomError.badRequest("La pension no esta vigente");
  }
}

export function isPensionPassExpired(to: number, now: number): boolean {
  return to !== -1 && now > to;
}
