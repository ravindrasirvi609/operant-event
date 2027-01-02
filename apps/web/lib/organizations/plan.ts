export const PLANS = ['FREE', 'STARTER', 'PRO'] as const;
export type Plan = (typeof PLANS)[number];

export const PLAN_NAMES: Record<Plan, string> = { FREE: 'Free', STARTER: 'Starter', PRO: 'Pro' };

/** `null` means no limit. */
export interface PlanLimits {
  activeEvents: number | null;
  registrationsPerEvent: number | null;
  members: number | null;
}

/** The same numbers as in packages/database/src/plan-limits.ts. */
export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  FREE: { activeEvents: 1, registrationsPerEvent: 100, members: 3 },
  STARTER: { activeEvents: 5, registrationsPerEvent: 1000, members: 15 },
  PRO: { activeEvents: null, registrationsPerEvent: null, members: null },
};

/** What a Super Admin sets. A null limit means the one of the plan. */
export interface PlanSettings {
  plan: Plan;
  /** The last day, as midnight UTC. */
  planExpiresAt: string | null;
  maxActiveEvents: number | null;
  maxRegistrationsPerEvent: number | null;
  maxMembers: number | null;
}

export interface OrganizationPlan extends PlanSettings {
  isExpired: boolean;
  limits: PlanLimits;
  usage: Record<keyof PlanLimits, number>;
}

/** The last day counts as a whole. */
export function hasEnded(planExpiresAt: string | null, now = new Date()): boolean {
  return planExpiresAt !== null && now.getTime() >= Date.parse(planExpiresAt) + 86_400_000;
}
