import type { DAMACFacility } from "@/lib/shared/types";
import type { AllocationLot, ThermalHeadroomReport } from "../types";

/**
 * Thermal envelope check.
 *
 * Mechanical cooling capacity = capacityMW × 1000 × (PUE − 1).
 * Allocated load must leave headroom = facility cooling capacity − Σ load × cooling factor.
 *
 * AI-zone racks (high density >40 kW) carry a 1.10× thermal multiplier vs
 * mixed-density racks per ASHRAE TC9.9 sustained-density guidance.
 */
const HIGH_DENSITY_THRESHOLD_KW = 40;
const HIGH_DENSITY_MULTIPLIER = 1.10;

export function thermalHeadroom(
  facility: DAMACFacility,
  allocations: AllocationLot[],
  rackDensityKWByRack: Record<string, number>,
): ThermalHeadroomReport {
  let weightedLoad = 0;
  const ashraeRiskZones = new Set<string>();

  for (const a of allocations) {
    const density = rackDensityKWByRack[a.rackId] ?? a.loadKW;
    const factor = density > HIGH_DENSITY_THRESHOLD_KW ? HIGH_DENSITY_MULTIPLIER : 1.0;
    weightedLoad += a.loadKW * factor;
    if (density > 60) ashraeRiskZones.add(a.rowZone);
  }
  const totalLoadKW = round(weightedLoad, 1);

  // Mechanical cooling capacity per ASHRAE 90.4 partial PUE concept.
  const facilityCoolingCapacityKW = round(facility.capacityMW * 1000 * (facility.puE - 1), 1);
  const thermalMarginKW = round(facilityCoolingCapacityKW - totalLoadKW, 1);

  return {
    totalLoadKW,
    facilityCoolingCapacityKW,
    thermalMarginKW,
    ashraeRiskZones: Array.from(ashraeRiskZones),
    passesEnvelope: thermalMarginKW > 0,
  };
}

function round(x: number, d = 1): number {
  const p = Math.pow(10, d);
  return Math.round(x * p) / p;
}
