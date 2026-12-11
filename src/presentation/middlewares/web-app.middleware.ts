import express, { type Express, type Request, type Response, type NextFunction } from "express";
import { existsSync } from "node:fs";
import path from "node:path";

export const registerWebApp = (app: Express, webDistPath: string): (() => void) => {
  const indexPath = path.resolve(webDistPath, "index.html");
  if (!webDistPath || !existsSync(indexPath)) return () => undefined;

  app.use(express.static(webDistPath));
  return () => {
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== "GET" || /^\/(?:api|socket\.io)(?:\/|$)/i.test(req.path)) return next();
      return res.sendFile(indexPath);
    });
  };
};
