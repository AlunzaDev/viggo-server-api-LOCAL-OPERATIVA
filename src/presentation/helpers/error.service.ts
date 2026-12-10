import { Response } from "express";
import { buildApiErrorBody } from "@alunzadev/viggo-contracts/api";
import { CustomError } from "../../domain/errors/custom.error";
import { translatePrismaError } from "../../infrastructure/datasources/postgres/prisma-errors";
import { logger } from "../../config/plugins/logger.plugin";

const INTERNAL_ERROR_MESSAGE = "Ocurrió un error inesperado";

const normalizeDetails = (details: unknown): object | null => {
    if (Array.isArray(details)) return { items: details };
    return details !== null && typeof details === "object" ? details : null;
};

const toApiError = (error: unknown): CustomError => {
    if (error instanceof CustomError) return error;

    const type = (error as { type?: unknown } | null)?.type;
    if (type === "entity.parse.failed") {
        return CustomError.badRequest("El cuerpo de la solicitud no es JSON válido");
    }
    if (type === "entity.too.large" || type === "parameters.too.many") {
        return new CustomError(413, "El cuerpo de la solicitud es demasiado grande", "PAYLOAD_TOO_LARGE");
    }
    if (type === "charset.unsupported" || type === "encoding.unsupported") {
        return new CustomError(415, "Formato de codificación no compatible", "UNSUPPORTED_MEDIA_TYPE");
    }
    if (type === "request.aborted" || type === "request.size.invalid") {
        return CustomError.badRequest("El cuerpo de la solicitud es inválido");
    }

    // OPERATIVO does not depend on Multer; recognize its Error shape without importing it.
    if (error instanceof Error && error.name === "MulterError" && "code" in error && typeof error.code === "string") {
        const code = error.code;
        if (code === "LIMIT_FILE_SIZE") {
            return new CustomError(413, "El archivo excede el tamaño permitido", "PAYLOAD_TOO_LARGE", { code });
        }
        const message = code === "LIMIT_FILE_COUNT" ? "Se enviaron demasiados archivos"
            : code === "LIMIT_UNEXPECTED_FILE" ? "Campo de archivo no esperado" : "Archivo inválido";
        return CustomError.badRequest(message, { code });
    }

    return CustomError.fromUnknown(translatePrismaError(error));
};

export class ErrorService {
    static send(res: Response, statusCode: number, message: string, code: string, details?: unknown) {
        return ErrorService.respond(res, statusCode, message, code, details);
    }

    static handleApiError(error: unknown, res: Response) {
        const customError = toApiError(error);
        const code = !(error instanceof CustomError) && customError.statusCode === 500
            ? "INTERNAL_ERROR"
            : customError.code;
        return ErrorService.respond(res, customError.statusCode, customError.message, code, customError.details, error);
    }

    private static respond(res: Response, statusCode: number, message: string, code: string, details: unknown, cause?: unknown) {
        if (statusCode >= 500) {
            logger.error("Error de la API", cause ?? { statusCode, message, code, details });
        }
        return res.status(statusCode).json(buildApiErrorBody(
            statusCode,
            statusCode === 500 ? INTERNAL_ERROR_MESSAGE : message,
            code,
            statusCode === 500 ? null : normalizeDetails(details),
        ));
    }
}
