export const AVAILABLE_USER_MODULES = [
  "cashPayments",
  "modules",
  "pensions",
  "pensionPasses",
  "tickets",
  "pensionMoves",
  "payments",
] as const;

export type UserModuleAccess = (typeof AVAILABLE_USER_MODULES)[number];

export const PERMISSION_LEVELS = ["view", "edit", "full"] as const;

export type PermissionLevel = (typeof PERMISSION_LEVELS)[number];

export type ModuleLevels = Partial<Record<UserModuleAccess, PermissionLevel>>;

const PERMISSION_LEVEL_RANK: Record<PermissionLevel, number> = {
  view: 0,
  edit: 1,
  full: 2,
};

export const isPermissionLevel = (value: unknown): value is PermissionLevel =>
  typeof value === "string" &&
  (PERMISSION_LEVELS as readonly string[]).includes(value);

export const normalizeModuleLevels = (
  modules: readonly UserModuleAccess[],
  raw: unknown,
): ModuleLevels => {
  const source =
    raw !== null && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  const levels: ModuleLevels = {};

  for (const module of modules) {
    const level = source[module];
    levels[module] = isPermissionLevel(level) ? level : "full";
  }

  return levels;
};

export const hasModuleLevel = (
  levels: ModuleLevels,
  module: UserModuleAccess,
  required: PermissionLevel,
): boolean =>
  PERMISSION_LEVEL_RANK[levels[module] ?? "full"] >=
  PERMISSION_LEVEL_RANK[required];

export const levelForMethod = (method: string): PermissionLevel => {
  const normalized = method.toUpperCase();
  if (normalized === "GET" || normalized === "HEAD") return "view";
  if (normalized === "DELETE") return "full";
  return "edit";
};

const USER_MODULE_SET = new Set<string>(AVAILABLE_USER_MODULES);

const MODULE_ALIASES: Record<string, UserModuleAccess> = {
  cashpayments: "cashPayments",
  pospayments: "cashPayments",

  modules: "modules",

  pensions: "pensions",

  pensionpasses: "pensionPasses",

  tickets: "tickets",

  pensionmoves: "pensionMoves",

  payments: "payments",
};

const normalizeModuleValue = (value: unknown): string => {
  const module = String(value ?? "").trim();
  return MODULE_ALIASES[module.toLowerCase()] ?? module;
};

export const normalizeUserModules = (value: unknown): UserModuleAccess[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(
    new Set(
      value
        .map(normalizeModuleValue)
        .filter((item): item is UserModuleAccess => USER_MODULE_SET.has(item)),
    ),
  );
};

export const getInvalidUserModules = (value: unknown): string[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(
    new Set(
      value
        .map(normalizeModuleValue)
        .filter((module) => !USER_MODULE_SET.has(module)),
    ),
  );
};

export const hasUserModuleAccess = (
  modules: UserModuleAccess[],
  module: UserModuleAccess,
): boolean => modules.includes(module);
