import damacFacilitiesJson from "@/data/damac-facilities.json";
import type { DAMACFacility } from "@/lib/shared/types";
import type { M5Input, M5Output, ZoneTelemetry } from "../types";
import { synthesizeZones } from "../synth/telemetry";
import { thermalLoad } from "./thermalLoad";
import { pueBreakdown } from "./pueModel";
import { setpointOptimizer } from "./setpointOptimizer";
import { kwhSavings } from "./kwhSavings";

function loadFacilities(): DAMACFacility[] {
  return (damacFacilitiesJson as unknown as { facilities: DAMACFacility[] }).facilities;
}

/** Pure — runs all M5 engines and produces a complete cooling analysis. */
export function runCoolingAnalysis(input: M5Input): M5Output {
  const facility = loadFacilities().find((f) => f.id === input.facilityId);
  if (!facility) {
    throw new Error(`Unknown facility "${input.facilityId}". Add it to damac-facilities.json.`);
  }

  // Snapshot baseline.
  const zones = synthesizeZones(facility, input);
  const thermal = thermalLoad(zones);
  const baselinePUE = pueBreakdown(facility, zones, input);

  // Optimization pass — produces per-zone setpoint proposals.
  const proposals = setpointOptimizer(zones, input);

  // Apply proposals to a virtual telemetry snapshot to compute proposed PUE.
  const proposedZones: ZoneTelemetry[] = zones.map((z) => {
    const p = proposals.find((pp) => pp.zone === z.zone);
    if (!p) return z;
    return {
      ...z,
      inletTempC: p.proposed.inletTempC,
      fanRpmPct: p.proposed.fanRpmPct,
      zonePUE: p.expectedZonePUE,
    };
  });
  const proposedPUE = pueBreakdown(facility, proposedZones, input);
  const savings = kwhSavings(baselinePUE, proposedPUE, facility.region);

  // Blocking flags — anything the safety_validator agent should call out.
  const blocking: string[] = [];
  if (thermal.zonesByStatus["out-of-band"] > 0) blocking.push("zones-out-of-ashrae-band");
  if (thermal.zonesByStatus["A2-allowable"] > 0) blocking.push("zones-in-A2");
  if (proposals.some((p) => !p.withinAshraeA1)) blocking.push("proposal-violates-A1");

  return {
    input,
    facility,
    zones,
    baselinePUE,
    proposedPUE,
    proposals,
    savings,
    blockingFlags: blocking,
    generatedAt: new Date().toISOString(),
    cite_ids: [
      "ashrae-tc99-thermal-2021",
      "ashrae-90-4-2022",
      "uptime-pue-survey-2024",
      "schneider-wp-49-pue",
      "schneider-wp-150-airflow",
      "deepmind-cooling-2018",
    ],
  };
}

export { thermalLoad, pueBreakdown, setpointOptimizer, kwhSavings };
