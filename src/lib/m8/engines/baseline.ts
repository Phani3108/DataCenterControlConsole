import type { BaselineProfile, SOCEvent } from "../types";

/**
 * Per-actor behavioral baseline.
 *
 * The "actor" can be a human user, a service principal, or an agent. We
 * compute mean events/hr, geographic distribution, hour-of-day bins,
 * and the resource set touched. Downstream classifier scores deviations
 * against this.
 *
 * Pattern reference: AWS GuardDuty's behavioral baselines and Azure SOC's
 * actor-anomaly profiles.
 */
export function buildBaselines(events: SOCEvent[], windowHours: number): BaselineProfile[] {
  const byActor: Record<string, SOCEvent[]> = {};
  for (const e of events) (byActor[e.actor] ??= []).push(e);

  return Object.entries(byActor).map(([actor, evs]): BaselineProfile => {
    const ratePerHour = evs.length / Math.max(1, windowHours);
    // Approximate stddev as sqrt(mean) under Poisson assumption.
    const std = Math.sqrt(Math.max(0.5, ratePerHour));
    const geos = Array.from(new Set(evs.map((e) => String(e.details.geo ?? "?"))));
    const resources = Array.from(new Set(evs.map((e) => e.resource)));
    const hourDist = new Array(24).fill(0);
    for (const e of evs) {
      const h = new Date(e.ts).getUTCHours();
      hourDist[h] += 1;
    }
    const total = hourDist.reduce((a, b) => a + b, 0) || 1;
    const normHourDist = hourDist.map((v) => round(v / total, 4));
    return {
      actor,
      meanRatePerHour: round(ratePerHour, 2),
      stdRatePerHour: round(std, 2),
      geographies: geos,
      hourDist: normHourDist,
      resources,
    };
  });
}

function round(x: number, d = 2): number { const p = Math.pow(10, d); return Math.round(x * p) / p; }
