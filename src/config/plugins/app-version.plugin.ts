import { readFileSync } from "node:fs";
import path from "node:path";

let cached: string | undefined;

/** The version in package.json: what this build of OPERATIVO is. */
export const appVersion = (): string => {
  cached ??=
    (JSON.parse(readFileSync(path.join(__dirname, "../../../package.json"), "utf8")) as { version?: string })
      .version ?? "";
  return cached;
};
