import { ErrorService } from "../helpers/error.service";
import { NextFunction, Request, Response } from "express";

interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  message?: string;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const DEFAULT_MESSAGE = "Demasiados intentos. Intenta de nuevo más tarde.";

class WindowCounter {
  private readonly buckets = new Map<string, Bucket>();
  private lastSweepAt = 0;

  constructor(private readonly windowMs: number) {}

  private sweep(now: number) {
    if (now - this.lastSweepAt < this.windowMs) return;
    this.lastSweepAt = now;
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
  }

  private current(key: string, now: number): Bucket | undefined {
    const bucket = this.buckets.get(key);
    return bucket && bucket.resetAt > now ? bucket : undefined;
  }

  count(key: string, now = Date.now()): number {
    return this.current(key, now)?.count ?? 0;
  }

  retryAfterSeconds(key: string, now = Date.now()): number {
    const bucket = this.current(key, now);
    return bucket ? Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) : 0;
  }

  increment(key: string, now = Date.now()): number {
    this.sweep(now);
    const bucket = this.current(key, now);
    if (!bucket) {
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
      return 1;
    }
    bucket.count += 1;
    return bucket.count;
  }

  reset(key: string) {
    this.buckets.delete(key);
  }
}

const clientIp = (req: Request) => req.ip || req.socket.remoteAddress || "unknown";

const tooManyRequests = (res: Response, retryAfterSeconds: number, message: string) => {
  res.setHeader("Retry-After", String(retryAfterSeconds));
  return ErrorService.send(res, 429, message, "TOO_MANY_REQUESTS");
};

export const rateLimitMiddleware = ({ windowMs, maxRequests, message = DEFAULT_MESSAGE }: RateLimitOptions) => {
  const counter = new WindowCounter(windowMs);
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = `${req.method}:${req.baseUrl}${req.path}:${clientIp(req)}`;
    if (counter.count(key, now) >= maxRequests) {
      return tooManyRequests(res, counter.retryAfterSeconds(key, now), message);
    }
    counter.increment(key, now);
    return next();
  };
};

export interface LoginAttemptLimitOptions {
  windowMs: number;
  maxFailuresPerAccount: number;
  maxFailuresPerIp: number;
  accountField: string;
  message?: string;
}

/** A wrong password is always 401 here; a 403 only comes after a right one (no access, offline login expired). */
const FAILED_LOGIN_STATUS = 401;

export const loginAttemptLimiter = ({
  windowMs,
  maxFailuresPerAccount,
  maxFailuresPerIp,
  accountField,
  message = DEFAULT_MESSAGE,
}: LoginAttemptLimitOptions) => {
  const accounts = new WindowCounter(windowMs);
  const addresses = new WindowCounter(windowMs);

  return (req: Request, res: Response, next: NextFunction) => {
    const rawAccount = req.body?.[accountField];
    const accountKey = typeof rawAccount === "string" || typeof rawAccount === "number"
      ? String(rawAccount).trim().toLowerCase()
      : "";
    const ipKey = clientIp(req);
    const now = Date.now();

    if (accountKey && accounts.count(accountKey, now) >= maxFailuresPerAccount) {
      return tooManyRequests(res, accounts.retryAfterSeconds(accountKey, now), message);
    }
    if (addresses.count(ipKey, now) >= maxFailuresPerIp) {
      return tooManyRequests(res, addresses.retryAfterSeconds(ipKey, now), message);
    }

    res.once("finish", () => {
      if (res.statusCode === FAILED_LOGIN_STATUS) {
        if (accountKey) accounts.increment(accountKey);
        addresses.increment(ipKey);
      } else if (res.statusCode >= 200 && res.statusCode < 300 && accountKey) {
        accounts.reset(accountKey);
      }
    });
    return next();
  };
};
