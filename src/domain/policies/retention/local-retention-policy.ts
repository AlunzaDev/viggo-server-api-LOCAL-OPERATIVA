/**
 * What the parking's PC can purge (docs/retencion.md). The operation kinds only lose rows the
 * cloud already has: rows with an unsent outbox event are kept, however old.
 */
export const LOCAL_RETENTION_TARGETS = [
  // A closed cash shift goes as a whole: its movements, payment sessions, counts and cuts.
  "cash_shifts",
  "cash_payment_sessions",
  "tickets",
  "payments",
  "pension_moves",
  "config_sync_audits",
  "binding_requests",
  "command_receipts",
] as const;
export type LocalRetentionTarget = (typeof LOCAL_RETENTION_TARGETS)[number];

const DAY_MS = 24 * 60 * 60 * 1000;

export type LocalRetentionDays = { operation: number; audit: number; commandReceipts: number };
export type LocalRetentionRule = { target: LocalRetentionTarget; days: number };

/**
 * What the parking's PC purges and after how many days (docs/retencion.md). Cash shifts and
 * sessions go before tickets: a payment session keeps its ticket. A rule with 0 days is skipped.
 */
export const localRetentionPlan = (days: LocalRetentionDays): LocalRetentionRule[] => ([
  { target: "cash_shifts", days: days.operation },
  { target: "cash_payment_sessions", days: days.operation },
  { target: "tickets", days: days.operation },
  { target: "payments", days: days.operation },
  { target: "pension_moves", days: days.operation },
  { target: "config_sync_audits", days: days.audit },
  { target: "binding_requests", days: days.audit },
  { target: "command_receipts", days: days.commandReceipts },
] satisfies LocalRetentionRule[]).filter((rule) => rule.days > 0);

export function retentionCutoff(now: number, days: number): number {
  return now - days * DAY_MS;
}
