import { z } from "zod";

z.config(z.locales.es());

export { z };

/** Required text: anything that is not a string counts as missing. */
export const requiredText = (message: string, { lower = false, trim = true } = {}) => z.preprocess(
  (value) => {
    if (typeof value !== "string") return "";
    const text = trim ? value.trim() : value;
    return lower ? text.toLowerCase() : text;
  },
  z.string().min(1, message),
);

/** Optional text: a non-string is ignored (undefined). */
export const optionalText = z.preprocess((value) => typeof value === "string" ? value.trim() : undefined, z.string().optional());

/** Optional number: sent as number or numeric text. */
export const optionalNumber = z.preprocess((value) => value === undefined ? undefined : Number(value), z.number().optional());

/** Number with a default when it is not sent. */
export const numberOr = (fallback: number) => z.preprocess((value) => value === undefined ? fallback : Number(value), z.number());
