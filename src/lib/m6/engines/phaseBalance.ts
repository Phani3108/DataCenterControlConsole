import type { AllocationLot, PhaseBalance } from "../types";

/**
 * 3-phase imbalance check (IEEE 1547-2018).
 *
 * imbalancePct = (max-min) / avg × 100
 *   <  3% — excellent
 *   <  6% — acceptable
 *   < 10% — borderline (action recommended)
 *   ≥ 10% — flagged (action required)
 */
export function phaseBalance(allocations: AllocationLot[]): PhaseBalance {
  const perPhaseKW = { A: 0, B: 0, C: 0 } as PhaseBalance["perPhaseKW"];
  for (const a of allocations) perPhaseKW[a.phase] += a.loadKW;

  const totalKW = round(perPhaseKW.A + perPhaseKW.B + perPhaseKW.C, 1);
  const phases = [perPhaseKW.A, perPhaseKW.B, perPhaseKW.C];
  const avg = totalKW / 3;
  const imbalance = avg > 0 ? round(((Math.max(...phases) - Math.min(...phases)) / avg) * 100, 1) : 0;

  let suggestion: string | undefined;
  if (imbalance >= 10) {
    const heaviest = (Object.entries(perPhaseKW) as [keyof typeof perPhaseKW, number][])
      .sort((a, b) => b[1] - a[1])[0][0];
    const lightest = (Object.entries(perPhaseKW) as [keyof typeof perPhaseKW, number][])
      .sort((a, b) => a[1] - b[1])[0][0];
    suggestion = `Move ~${Math.round((perPhaseKW[heaviest] - avg) / 2)} kW from phase ${heaviest} to phase ${lightest} to drop below 6%.`;
  }

  return {
    totalKW: round(totalKW, 1),
    perPhaseKW: {
      A: round(perPhaseKW.A, 1),
      B: round(perPhaseKW.B, 1),
      C: round(perPhaseKW.C, 1),
    },
    imbalancePct: imbalance,
    rebalanceSuggestion: suggestion,
  };
}

function round(x: number, d = 1): number {
  const p = Math.pow(10, d);
  return Math.round(x * p) / p;
}
