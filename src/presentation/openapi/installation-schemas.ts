import { z } from "./zod";

export const InstallationSchema = z.strictObject({
  configured: z.boolean(),
  installationId: z.string(),
  status: z.string(),
  source: z.unknown(),
  proyectoId: z.string().nullable(),
  proyectoNombre: z.string().nullable(),
  proyectoIdentificador: z.string().nullable(),
  cloudRequestId: z.string().nullable(),
  reviewNote: z.string().nullable(),
  requestedAt: z.unknown().nullable(),
  reviewedAt: z.unknown().nullable(),
  assignedByUserId: z.string().nullable(),
  assignedAt: z.unknown().nullable(),
  hasEncryptedSyncToken: z.boolean().meta({ description: "Indica si existe un token cifrado; el token no se publica" }),
  cloudCredentials: z.boolean(),
  syncTokenIssuedAt: z.unknown().nullable(),
  updatedAt: z.unknown().nullable(),
}).meta({ id: "Installation" });

export const InstallationResponseSchema = z.strictObject({ installation: InstallationSchema });

export const InstallationLinkInputSchema = z.strictObject({
  installationLinkToken: z.string(),
  browserCoordinates: z.tuple([z.number(), z.number()]).optional(),
  browserLocationAccuracy: z.number().optional(),
  browserLocationCapturedAt: z.number().optional(),
}).meta({ id: "InstallationLinkInput" });

export const InstallationPreviewInputSchema = z.strictObject({ installationLinkToken: z.string() })
  .meta({ id: "InstallationPreviewInput" });

export const InstallationResetInputSchema = z.strictObject({ installationId: z.string() })
  .meta({ id: "InstallationResetInput" });

export const InstallationProjectPreviewSchema = z.strictObject({
  nombre: z.string(),
  identificador: z.string(),
}).catchall(z.unknown()).meta({ id: "InstallationProjectPreview" });
