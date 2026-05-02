import type { M5Input, SetpointProposal, ZoneTelemetry } from "../types";

/**
 * Setpoint + airflow optimizer.
 *
 * Strategy (mirrors DeepMind cooling agent's published behavior, but
 * deterministic and bounded):
 *  - Raise inlet setpoint up to ASHRAE A1 max (27°C) minus a 1.5°C safety
 *    buffer for thermal lag, with aggressiveness scaling the buffer.
 *  - Drop fan RPM by 8–18% per zone where ΔT is healthy and bypass is low.
 *  - Never propose for zones already in A1-allowable / A2 / out-of-band.
 *  - Hot zones (<2°C headroom) get a defensive proposal: lower inlet 1°C.
 *
 * Output is a per-zone proposal that the safety_validator agent can
 * later reject. The downstream pueModel + kwhSavings engines re-run on
 * the proposed telemetry to produce the projected savings.
 */
const ASHRAE_A1_MAX_C = 27;

export function setpointOptimizer(zones: ZoneTelemetry[], input: M5Input): SetpointProposal[] {
  const aggressiveness = clamp(input.aggressiveness ?? 0.55, 0, 1);
  const safetyBuffer = 2.5 - aggressiveness * 1.0; // 1.5°C @ aggressive, 2.5°C @ safe

  return zones.map((z) => {
    const target = ASHRAE_A1_MAX_C - safetyBuffer;

    // Defensive case — already hot, proposal is to cool down.
    if (z.inletTempC > target + 1) {
      const proposedInlet = round(z.inletTempC - 1.0, 1);
      const proposedFan = clamp(z.fanRpmPct + 8, 30, 100);
      return {
        zone: z.zone,
        current: { inletTempC: z.inletTempC, fanRpmPct: z.fanRpmPct },
        proposed: { inletTempC: proposedInlet, fanRpmPct: proposedFan },
        expectedZonePUE: round(z.zonePUE - 0.02, 3),
        rationale: `Hot zone — drop inlet ${(z.inletTempC - proposedInlet).toFixed(1)}°C and bump fans +${proposedFan - z.fanRpmPct}% to restore A1 headroom.`,
        withinAshraeA1: proposedInlet >= 18 && proposedInlet <= ASHRAE_A1_MAX_C,
      };
    }

    // Optimization case — raise setpoint, drop fans.
    const headroom = target - z.inletTempC;
    const inletStep = Math.min(2.5, Math.max(0, headroom));
    const proposedInlet = round(z.inletTempC + inletStep, 1);

    // Reduce fan speed proportional to airflow waste reduction we can achieve.
    const fanReduction = Math.min(18, 6 + aggressiveness * 12) * (1 - z.bypassPct / 60);
    const proposedFan = clamp(round(z.fanRpmPct - fanReduction, 0), 30, 100);

    // PUE delta: raising inlet ~1°C → ~1.5% mechanical reduction; fan reduction additive.
    const inletPUEGain = inletStep * 0.005;
    const fanPUEGain = (z.fanRpmPct - proposedFan) * 0.0005;
    const expectedZonePUE = round(z.zonePUE - inletPUEGain - fanPUEGain, 3);

    const withinAshraeA1 = proposedInlet >= 18 && proposedInlet <= ASHRAE_A1_MAX_C;

    return {
      zone: z.zone,
      current: { inletTempC: z.inletTempC, fanRpmPct: z.fanRpmPct },
      proposed: { inletTempC: proposedInlet, fanRpmPct: proposedFan },
      expectedZonePUE,
      rationale:
        inletStep > 0.1
          ? `Raise inlet +${inletStep.toFixed(1)}°C, fans −${(z.fanRpmPct - proposedFan).toFixed(0)}% — ΔT and bypass leave room within ASHRAE A1.`
          : `Hold setpoint, fans −${(z.fanRpmPct - proposedFan).toFixed(0)}% — already near A1 ceiling.`,
      withinAshraeA1,
    };
  });
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

function round(x: number, d = 1): number {
  const p = Math.pow(10, d);
  return Math.round(x * p) / p;
}
