import type { DAMACFacility } from "@/lib/shared/types";
import type { M5Input, PUEBreakdown, ZoneTelemetry } from "../types";

/**
 * PUE breakdown — partial PUE per ASHRAE 90.4 (Mechanical, Electrical,
 * Lighting/Misc). Total PUE = totalFacilityMW / itLoadMW.
 *
 * Mechanical share scales with average fan utilization, ambient temp, and
 * airflow waste (bypass + recirculation). Electrical losses are derived
 * from rack density and feeder utilization (a fixed 6–8% range). Lighting
 * + misc is a flat 0.5%.
 */
export function pueBreakdown(
  facility: DAMACFacility,
  zones: ZoneTelemetry[],
  input: M5Input,
): PUEBreakdown {
  const itLoadMW = zones.reduce((acc, z) => acc + (z.rackDensityKW * z.rackCount) / 1000, 0);

  const avgFan = zones.reduce((acc, z) => acc + z.fanRpmPct, 0) / Math.max(1, zones.length);
  const avgBypass = zones.reduce((acc, z) => acc + z.bypassPct, 0) / Math.max(1, zones.length);
  const avgRecirc = zones.reduce((acc, z) => acc + z.recirculationPct, 0) / Math.max(1, zones.length);

  // Mechanical PUE — base 0.20 for liquid-DLC, 0.30 for hybrid, 0.40 for air.
  // Ambient pull: every 1°C above 30 adds ~0.005 to mechanical PUE.
  const coolingBase = facility.coolingType === "liquid-dlc" ? 0.20 : facility.coolingType === "immersion" ? 0.18 : facility.coolingType === "hybrid" ? 0.30 : 0.40;
  const ambientPenalty = Math.max(0, (input.ambientTempC - 30) * 0.005);
  const fanPenalty = Math.max(0, (avgFan - 60) / 100) * 0.06;
  const airflowWaste = ((avgBypass + avgRecirc) / 100) * 0.04;
  const mechanicalPUE = round(coolingBase + ambientPenalty + fanPenalty + airflowWaste, 3);

  // Electrical PUE — UPS double-conversion + transformer + busbar losses.
  const electricalPUE = round(0.06 + (avgFan / 100) * 0.01, 3);

  const lightingMiscPUE = 0.005;

  const pue = round(1 + mechanicalPUE + electricalPUE + lightingMiscPUE, 3);

  const mechanicalCoolingMW = round(itLoadMW * mechanicalPUE, 3);
  const electricalLossesMW = round(itLoadMW * electricalPUE, 3);
  const lightingMiscMW = round(itLoadMW * lightingMiscPUE, 3);
  const totalFacilityMW = round(itLoadMW + mechanicalCoolingMW + electricalLossesMW + lightingMiscMW, 3);

  return {
    itLoadMW: round(itLoadMW, 3),
    mechanicalCoolingMW,
    electricalLossesMW,
    lightingMiscMW,
    totalFacilityMW,
    pue,
    mechanicalPUE,
    electricalPUE,
  };
}

function round(x: number, d = 3): number {
  const p = Math.pow(10, d);
  return Math.round(x * p) / p;
}
