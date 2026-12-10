const STATUSES = ["updated", "rolled_back", "failed"] as const;
export type UpdateResultStatus = (typeof STATUSES)[number];

/** How a device's last update ended, as it reports it in the heartbeat. */
export interface UpdateResult {
  id: string;
  status: UpdateResultStatus;
  from: string;
  to: string;
  reason: string;
}

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export const parseUpdateResult = (value: unknown): UpdateResult | null => {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  const id = text(item.id, 80);
  const status = STATUSES.find((candidate) => candidate === item.status);
  if (!id || !status) return null;
  return { id, status, from: text(item.from, 40), to: text(item.to, 40), reason: text(item.reason, 500) };
};

export const describeUpdateResult = (result: UpdateResult): string => {
  if (result.status === "updated") return `El equipo se actualizo de ${result.from || "?"} a ${result.to || "?"}.`;
  const what = result.status === "rolled_back" ? "regreso a la version anterior" : "no pudo actualizarse";
  return `El equipo ${what} (${result.from || "?"} a ${result.to || "?"})${result.reason ? `: ${result.reason}` : "."}`;
};
