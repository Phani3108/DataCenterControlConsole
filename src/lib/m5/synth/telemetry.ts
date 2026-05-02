/**
 * Synthetic per-zone telemetry generator for M5.
 *
 * Real DAMAC facility telemetry isn't on a public feed, so we synthesize a
 * plausible per-zone baseline from the facility metadata. Determinism is
 * critical: identical input → identical telemetry, so demo replays match.
 */
import type { DAMACFacility } from "@/lib/shared/types";
import type { M5Input, ZoneTelemetry } from "../types";

const ZONE_LABELS = ["Zone-A", "Zone-B", "Zone-C", "Zone-D", "Zone-E", "Zone-F"];

/** Tiny deterministic PRNG seeded by string. */
function seedFn(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 100000) / 100000;
  };
}

function ashraeStatus(inlet: number): ZoneTelemetry["ashraeStatus"] {
  if (inlet >= 18 && inlet <= 27) return "A1-recommended";
  if (inlet >= 15 && inlet <= 32) return "A1-allowable";
  if (inlet >= 10 && inlet <= 35) return "A2-allowable";
  return "out-of-band";
}

export function synthesizeZones(facility: DAMACFacility, input: M5Input): ZoneTelemetry[] {
  const rng = seedFn(`${facility.id}::${input.hourOfDay}::${input.itLoadMW}::${input.ambientTempC}`);

  // Distribute IT load across 6 zones with some variance.
  const baseLoadPerZoneMW = input.itLoadMW / ZONE_LABELS.length;
  const aiZones = Math.round(input.aiTrainingShare * ZONE_LABELS.length);

  return ZONE_LABELS.map((zone, idx) => {
    const isAI = idx < aiZones;
    const densityKW = isAI ? facility.maxRackDensityKW : Math.max(8, facility.maxRackDensityKW * 0.4);
    const rackCount = Math.max(8, Math.round((baseLoadPerZoneMW * 1000) / densityKW));

    // Inlet drifts up with ambient + AI density. Cooling-overprovisioned facilities
    // (typical state) sit ~22°C, leaving ~3°C of headroom against the 27°C limit.
    const ambientPenalty = Math.max(0, (input.ambientTempC - 25) * 0.05);
    const aiPenalty = isAI ? 0.6 : 0.0;
    const noise = (rng() - 0.5) * 1.0;
    const inletTempC = round(20.5 + ambientPenalty + aiPenalty + noise, 1);

    // ΔT — well-managed AI rack typically 12–18°C; air cooled mixed often 8–12°C.
    const deltaT = round((isAI ? 14 : 10) + (rng() - 0.5) * 2, 1);
    const outletTempC = round(inletTempC + deltaT, 1);

    // Fan speed — tracks load + safety margin.
    const fanRpmPct = round(58 + (isAI ? 12 : 0) + ambientPenalty * 50 + (rng() - 0.5) * 6, 0);

    // Airflow management — bypass and recirculation. AI zones tend to be tighter.
    const bypassPct = round(isAI ? 8 + rng() * 4 : 14 + rng() * 8, 0);
    const recirculationPct = round(isAI ? 4 + rng() * 3 : 9 + rng() * 5, 0);

    const ashr = ashraeStatus(inletTempC);
    // Approx zone PUE — per-zone mechanical share scaled by fan/density imbalance.
    const fanFactor = fanRpmPct / 60;
    const zonePUE = round(facility.puE + (fanFactor - 1) * 0.08 + (bypassPct / 100) * 0.05, 3);

    return {
      zone,
      rackCount,
      rackDensityKW: densityKW,
      inletTempC,
      outletTempC,
      deltaTC: deltaT,
      fanRpmPct: clamp(fanRpmPct, 30, 100),
      bypassPct: clamp(bypassPct, 2, 35),
      recirculationPct: clamp(recirculationPct, 1, 25),
      zonePUE,
      ashraeStatus: ashr,
    };
  });
}

function round(x: number, d = 1): number {
  const p = Math.pow(10, d);
  return Math.round(x * p) / p;
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}
