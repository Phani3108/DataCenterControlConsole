import type { ZoneTelemetry } from "../types";

/**
 * Thermal load distribution and ASHRAE compliance check.
 *
 * Reports per-zone IT load, headroom against the ASHRAE A1 27°C ceiling,
 * and any zones that have already drifted into A2 / out-of-band status.
 * The optimizer engine then knows which zones it cannot raise further.
 */
export interface ThermalLoadReport {
  totalRacks: number;
  totalDensityKWAvg: number;
  totalITLoadMW: number;
  zonesByStatus: Record<ZoneTelemetry["ashraeStatus"], number>;
  /** Zones with <2°C of headroom against ASHRAE A1 27°C. */
  hotZones: string[];
  /** Zones with >5°C of headroom — candidates for setpoint relaxation. */
  coolHeadroomZones: string[];
  factors: Record<string, number>;
  cite_ids: string[];
}

const ASHRAE_A1_INLET_MAX_C = 27;
const ASHRAE_A1_INLET_MIN_C = 18;
const HOT_HEADROOM_THRESHOLD_C = 2;
const COOL_HEADROOM_THRESHOLD_C = 5;

export function thermalLoad(zones: ZoneTelemetry[]): ThermalLoadReport {
  const totalRacks = zones.reduce((acc, z) => acc + z.rackCount, 0);
  const totalDensityKWAvg = round(
    zones.reduce((acc, z) => acc + z.rackDensityKW * z.rackCount, 0) / Math.max(1, totalRacks),
    1,
  );
  const totalITLoadMW = round(
    zones.reduce((acc, z) => acc + (z.rackDensityKW * z.rackCount) / 1000, 0),
    2,
  );

  const zonesByStatus: ThermalLoadReport["zonesByStatus"] = {
    "A1-recommended": 0,
    "A1-allowable": 0,
    "A2-allowable": 0,
    "out-of-band": 0,
  };
  const hotZones: string[] = [];
  const coolHeadroomZones: string[] = [];

  for (const z of zones) {
    zonesByStatus[z.ashraeStatus] += 1;
    const headroom = ASHRAE_A1_INLET_MAX_C - z.inletTempC;
    if (headroom < HOT_HEADROOM_THRESHOLD_C) hotZones.push(z.zone);
    if (headroom > COOL_HEADROOM_THRESHOLD_C) coolHeadroomZones.push(z.zone);
  }

  return {
    totalRacks,
    totalDensityKWAvg,
    totalITLoadMW,
    zonesByStatus,
    hotZones,
    coolHeadroomZones,
    factors: {
      ashraeMinC: ASHRAE_A1_INLET_MIN_C,
      ashraeMaxC: ASHRAE_A1_INLET_MAX_C,
      hotHeadroomThresholdC: HOT_HEADROOM_THRESHOLD_C,
      coolHeadroomThresholdC: COOL_HEADROOM_THRESHOLD_C,
    },
    cite_ids: ["ashrae-tc99-thermal-2021", "schneider-wp-150-airflow"],
  };
}

function round(x: number, d = 1): number {
  const p = Math.pow(10, d);
  return Math.round(x * p) / p;
}
