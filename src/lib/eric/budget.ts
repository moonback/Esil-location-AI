/** Pure quota and cost rules for Eric sessions (kept free of I/O so they can be unit-tested). */

export type EricSessionUsage = {
  started_at: string;
  ended_at: string | null;
  max_minutes: number;
  estimated_cost_eur: number | null;
};

/** Billed minutes of a session; an unclosed one (tab closed, crash) counts at its maximum, conservatively. */
export function sessionMinutes(session: EricSessionUsage): number {
  if (!session.ended_at || session.estimated_cost_eur === null) return session.max_minutes;
  const seconds = (new Date(session.ended_at).getTime() - new Date(session.started_at).getTime()) / 1000;
  return Math.min(session.max_minutes, Math.max(0, seconds) / 60);
}

export function sessionCost(session: EricSessionUsage, costPerMinuteEur: number): number {
  if (session.ended_at && session.estimated_cost_eur !== null) return Number(session.estimated_cost_eur);
  return sessionMinutes(session) * costPerMinuteEur;
}

export function monthlySpend(sessions: EricSessionUsage[], costPerMinuteEur: number): number {
  return sessions.reduce((total, session) => total + sessionCost(session, costPerMinuteEur), 0);
}

/** Whether a new session of `maxMinutes` still fits in the budget. */
export function canAffordSession(spentEur: number, budgetEur: number, maxMinutes: number, costPerMinuteEur: number): boolean {
  return spentEur + maxMinutes * costPerMinuteEur <= budgetEur;
}

/** Duration actually charged when a session ends, capped by its maximum. */
export function closingDurationSeconds(startedAt: string, now: Date, maxMinutes: number): number {
  const seconds = Math.round((now.getTime() - new Date(startedAt).getTime()) / 1000);
  return Math.min(maxMinutes * 60, Math.max(0, seconds));
}

export function monthStartUtc(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export function dayStartUtc(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}
