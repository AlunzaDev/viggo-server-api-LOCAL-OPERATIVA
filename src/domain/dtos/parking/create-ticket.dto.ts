import { numberOr, optionalText, requiredText, z } from "../shared/zod";

/** A new ticket always starts active and unpaid; the financial fields are not taken from the body. */
export const CreateTicketSchema = z.object({
  proyecto: requiredText("'proyecto' es requerido"),
  entrada: requiredText("'entrada' es requerido"),
  usuario: requiredText("'usuario' es requerido"),
  idBoleto: requiredText("'idBoleto' es requerido"),
  horaInicio: z.preprocess((value) => Number(value), z.number({ error: "'horaInicio' es requerido" })),
  horaConsulta: numberOr(-1),
  horaSalida: numberOr(-1),
  duracion: numberOr(0),
  salida: optionalText,
}).transform((ticket) => ({
  ...ticket,
  horaCobro: -1,
  monto: 0,
  pagado: false,
  status: "ACTIVE" as const,
  barrierOpenedAt: -1,
  barrierConfirmedAt: -1,
  fraudDetectedAt: -1,
  fraudReason: "",
}));

export type CreateTicketDto = z.infer<typeof CreateTicketSchema>;
