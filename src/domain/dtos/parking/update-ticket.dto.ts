import { optionalNumber, optionalText, z } from "../shared/zod";

const FINANCIAL_FIELDS = ["pagado", "monto", "horaCobro"] as const;
const STATUSES = ["ACTIVE", "COMPLETED", "FRAUD"] as const;

export const UpdateTicketInputSchema = z.looseObject({
  proyecto: z.string().optional(), entrada: z.string().optional(), usuario: z.string().optional(), idBoleto: z.string().optional(),
  horaInicio: z.union([z.number(), z.string()]).optional(), horaConsulta: z.union([z.number(), z.string()]).optional(),
  horaSalida: z.union([z.number(), z.string()]).optional(), duracion: z.union([z.number(), z.string()]).optional(),
  salida: z.string().optional(), status: z.enum(STATUSES).optional(), barrierOpenedAt: z.union([z.number(), z.string()]).optional(),
  barrierConfirmedAt: z.union([z.number(), z.string()]).optional(), fraudDetectedAt: z.union([z.number(), z.string()]).optional(),
  fraudReason: z.string().optional(),
}).meta({ id: "UpdateTicketInput" });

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
