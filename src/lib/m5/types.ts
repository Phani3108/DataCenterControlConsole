/**
 * M5 · Cooling & PUE Co-pilot — types.
 *
 * Closed-loop cooling optimization. The engines on the TS side compute a
 * deterministic baseline (per-zone thermal load, current PUE, ASHRAE
 * envelope compliance) and propose a setpoint+airflow plan that reduces
 * mechanical-cooling energy without violating thermal bounds. The agent
 * runtime then debates the plan: a Telemetry Watcher reads the data, an
 * Optimizer pushes for aggressive savings, a Safety Validator pushes back
 * when the proposal nears the ASHRAE limits, and the Narrator (Opus)
 * renders the final recommendation.
 *
 * Pattern reference: Google DeepMind's data-center cooling agent (40%
 * reduction in cooling-energy use) and ASHRAE TC9.9 thermal envelopes.
 */

import type { DAMACFacility } from "@/lib/shared/types";

export interface M5Input {
  facilityId: string;
  /** Hour of day (0..23) used to model ambient temp + diurnal load. */
  hourOfDay: number;
  /** Outside dry-bulb temperature in °C. */
  ambientTempC: number;
  /** IT load in MW (must be ≤ facility.capacityMW). */
  itLoadMW: number;
  /** 0..1 — fraction of racks running AI training (high power density). */
  aiTrainingShare: number;
  /** Optional override of the strategy aggressiveness (0=safe, 1=aggressive). */
  aggressiveness?: number;
}

export interface ZoneTelemetry {
  zone: string;                       // "Zone-A" .. "Zone-F"
  rackCount: number;
  rackDensityKW: number;
  /** Inlet (cold-aisle) temperature, °C. ASHRAE A1 recommended 18–27. */
  inletTempC: number;
  /** Outlet (hot-aisle) temperature, °C. */
  outletTempC: number;
  /** ΔT across rack — high ΔT = good airflow management. */
  deltaTC: number;
  /** CRAH/CRAC unit fan speed, % of max. */
  fanRpmPct: number;
  /** % of cool air bypassing the IT load (Schneider WP #150). */
  bypassPct: number;
  /** % of hot exhaust recirculating to inlets. */
  recirculationPct: number;
  /** Calculated zone PUE contribution. */
  zonePUE: number;
  /** ASHRAE compliance status. */
  ashraeStatus: "A1-recommended" | "A1-allowable" | "A2-allowable" | "out-of-band";
}

export interface PUEBreakdown {
  itLoadMW: number;
  mechanicalCoolingMW: number;
  electricalLossesMW: number;
  lightingMiscMW: number;
  totalFacilityMW: number;
  pue: number;
  /** Mechanical PUE per ASHRAE 90.4 partial-PUE concept. */
  mechanicalPUE: number;
  /** Electrical PUE per ASHRAE 90.4. */
  electricalPUE: number;
}

export interface SetpointProposal {
  zone: string;
  current: { inletTempC: number; fanRpmPct: number };
  proposed: { inletTempC: number; fanRpmPct: number };
  expectedZonePUE: number;
  rationale: string;
  /** Hard bound — proposal must keep this true. */
  withinAshraeA1: boolean;
}

export interface SavingsForecast {
  baselinekWhPerDay: number;
  proposedkWhPerDay: number;
  savedkWhPerDay: number;
  savedPct: number;
  annualUSDSaved: number;
  /** Average kWh/MWh power price used for the dollar conversion. */
  pricePerMWhUSD: number;
  /** Tonne CO2e avoided per year given grid intensity. */
  tCO2eAvoidedPerYear: number;
}

export interface M5Output {
  input: M5Input;
  facility: DAMACFacility;
  zones: ZoneTelemetry[];
  baselinePUE: PUEBreakdown;
  proposedPUE: PUEBreakdown;
  proposals: SetpointProposal[];
  savings: SavingsForecast;
  blockingFlags: string[];
  generatedAt: string;
  cite_ids: string[];
}
