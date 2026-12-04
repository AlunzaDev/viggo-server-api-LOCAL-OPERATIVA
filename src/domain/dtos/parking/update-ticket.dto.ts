import { optionalNumber, optionalText, z } from "../shared/zod";

const FINANCIAL_FIELDS = ["pagado", "monto", "horaCobro"] as const;
const STATUSES = ["ACTIVE", "COMPLETED", "FRAUD"] as const;

/** The financial fields only change through a confirmed payment, never through an edit. */
export const UpdateTicketSchema = z.looseObject({})
  .superRefine((body, ctx) => {
    const sent = FINANCIAL_FIELDS.filter((field) => body[field] !== undefined);
    if (sent.length > 0) {
      ctx.addIssue({ code: "custom", message: `Los campos financieros solo pueden cambiar durante un cobro confirmado: ${sent.join(", ")}`, path: [sent[0]] });
    }
  })
  .pipe(z.object({
    proyecto: optionalText,
    entrada: optionalText,
    usuario: optionalText,
    idBoleto: optionalText,
    horaInicio: optionalNumber,
    horaConsulta: optionalNumber,
    horaSalida: optionalNumber,
    duracion: optionalNumber,
    salida: optionalText,
    status: z.unknown().transform((status) => STATUSES.find((value) => value === status)).optional(),
    barrierOpenedAt: optionalNumber,
    barrierConfirmedAt: optionalNumber,
    fraudDetectedAt: optionalNumber,
    fraudReason: optionalText,
  }));

export type UpdateTicketDto = z.infer<typeof UpdateTicketSchema>;
