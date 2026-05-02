import type { AllocationLot, RedundancyReport } from "../types";

/**
 * N-1 feeder redundancy + reliability summary (IEEE 3006.7-2017).
 *
 * The principle: if any single feeder fails, the surviving feeders must
 * still carry the entire load. We compute:
 *   - load per feeder
 *   - the worst-case "lose biggest feeder" residual load
 *   - margin against the rated total feeder capacity
 *
 * Default per-feeder capacity is sized to 1.6× facility utilization
 * baseline — i.e. industry norm of 60% load → 100% on N-1.
 */
const FEEDER_CAPACITY_KW = 4000; // 4 MW per feeder, mid-range industrial
const N1_RESERVE_FRACTION = 0.05; // keep 5% reserve for transient swings

export function n1Redundancy(allocations: AllocationLot[]): RedundancyReport {
  const feederLoads: Record<string, number> = {};
  for (const a of allocations) {
    feederLoads[a.feeder] = round((feederLoads[a.feeder] ?? 0) + a.loadKW, 1);
  }
  const feedersUsed = Object.keys(feederLoads).sort();
  const totalLoad = sumValues(feederLoads);
  const totalFeederCapacityKW = feedersUsed.length * FEEDER_CAPACITY_KW;

  if (feedersUsed.length === 0) {
    return {
      feedersUsed,
      feederLoads,
      worstCaseLoadKW: 0,
      totalFeederCapacityKW,
      n1MarginKW: 0,
      passesN1: false,
      reliabilitySummary: "No feeders allocated — workload not yet placed.",
    };
  }

  // Worst case = lose the heaviest feeder; remaining feeders carry total load
  const heaviest = Math.max(...Object.values(feederLoads));
  const remainingFeeders = feedersUsed.length - 1;
  const remainingCapacity = remainingFeeders * FEEDER_CAPACITY_KW;
  const worstCaseLoadKW = totalLoad; // what the survivors need to carry
  const usableCapacityKW = remainingCapacity * (1 - N1_RESERVE_FRACTION);
  const n1MarginKW = round(usableCapacityKW - worstCaseLoadKW, 1);
  const passesN1 = n1MarginKW > 0;

  const reliabilitySummary = passesN1
    ? `N-1 OK: lose any single feeder (worst = ${heaviest.toFixed(0)} kW), surviving capacity ${remainingCapacity.toFixed(0)} kW absorbs the ${totalLoad.toFixed(0)} kW total with ${n1MarginKW.toFixed(0)} kW margin.`
    : `N-1 FAIL: residual capacity (${usableCapacityKW.toFixed(0)} kW after 5% reserve) cannot carry total load ${totalLoad.toFixed(0)} kW. Add ${Math.ceil(-n1MarginKW / FEEDER_CAPACITY_KW)} feeder(s) or reduce per-feeder loading.`;

  return {
    feedersUsed,
    feederLoads,
    worstCaseLoadKW: round(worstCaseLoadKW, 1),
    totalFeederCapacityKW,
    n1MarginKW,
    passesN1,
    reliabilitySummary,
  };
}

function sumValues(o: Record<string, number>): number {
  return Object.values(o).reduce((a, b) => a + b, 0);
}

function round(x: number, d = 1): number {
  const p = Math.pow(10, d);
  return Math.round(x * p) / p;
}
