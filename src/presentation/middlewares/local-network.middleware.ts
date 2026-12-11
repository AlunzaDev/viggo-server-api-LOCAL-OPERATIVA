import type { NextFunction, Request, Response } from "express";
import { ErrorService } from "../helpers/error.service";

const normalizeIp = (value: string) => value.startsWith("::ffff:") ? value.slice(7) : value;

export const isLocalNetworkAddress = (value: string): boolean => {
  const ip = normalizeIp(value.trim());
  if (ip === "::1" || ip.startsWith("fc") || ip.startsWith("fd")) return true;
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  return parts[0] === 127
    || parts[0] === 10
    || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31)
    || (parts[0] === 192 && parts[1] === 168);
};

export const requireLocalNetwork = (req: Request, res: Response, next: NextFunction) => {
  const address = req.ip || req.socket.remoteAddress || "";
  if (!isLocalNetworkAddress(address)) {
    return ErrorService.send(res, 403, "La ruta solo acepta llamadas locales", "FORBIDDEN");
  }
  return next();
};
