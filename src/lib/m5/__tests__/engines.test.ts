import { describe, it, expect } from "vitest";
import damacFacilitiesJson from "@/data/damac-facilities.json";
import type { DAMACFacility } from "@/lib/shared/types";
import { runCoolingAnalysis, thermalLoad, pueBreakdown, setpointOptimizer, kwhSavings } from "../engines";
import { synthesizeZones } from "../synth/telemetry";
import type { M5Input, ZoneTelemetry } from "../types";

const FACILITIES = (damacFacilitiesJson as unknown as { facilities: DAMACFacility[] }).facilities;
const findFacility = (id: string): DAMACFacility => {
  const f = FACILITIES.find((x) => x.id === id);
  if (!f) throw new Error(`Test fixture missing facility ${id}`);
  return f;
};

const baseInput: M5Input = {
  facilityId: "jakarta-2",
  hourOfDay: 14,
  ambientTempC: 33,
  itLoadMW: 18,
  aiTrainingShare: 0.7,
  aggressiveness: 0.55,
};

const mkZone = (over: Partial<ZoneTelemetry>): ZoneTelemetry => ({
  zone: "Z",
  rackCount: 10,
  rackDensityKW: 30,
  inletTempC: 22,
  outletTempC: 36,
  deltaTC: 14,
  fanRpmPct: 60,
  bypassPct: 10,
  recirculationPct: 5,
  zonePUE: 1.4,
  ashraeStatus: "A1-recommended",
  ...over,
});

describe("M5 · thermalLoad", () => {
  it("classifies hot zones (<2°C A1 headroom)", () => {
    const zones = [
      mkZone({ zone: "A", inletTempC: 26.0 }),  // 1°C headroom
      mkZone({ zone: "B", inletTempC: 22.0 }),  // 5°C headroom
    ];
    const r = thermalLoad(zones);
    expect(r.hotZones).toContain("A");
    expect(r.hotZones).not.toContain("B");
  });

  it("classifies cool-headroom zones (>5°C A1 headroom)", () => {
    const zones = [
      mkZone({ zone: "C", inletTempC: 19 }),  // 8°C headroom
      mkZone({ zone: "D", inletTempC: 24 }),  // 3°C headroom
    ];
    const r = thermalLoad(zones);
    expect(r.coolHeadroomZones).toContain("C");
    expect(r.coolHeadroomZones).not.toContain("D");
  });

  it("counts zones by ASHRAE status", () => {
    const zones = [
      mkZone({ ashraeStatus: "A1-recommended" }),
      mkZone({ ashraeStatus: "A1-recommended" }),
      mkZone({ ashraeStatus: "A1-allowable" }),
      mkZone({ ashraeStatus: "out-of-band" }),
    ];
    const r = thermalLoad(zones);
    expect(r.zonesByStatus["A1-recommended"]).toBe(2);
    expect(r.zonesByStatus["A1-allowable"]).toBe(1);
    expect(r.zonesByStatus["out-of-band"]).toBe(1);
  });
});

describe("M5 · pueBreakdown", () => {
  const zones = synthesizeZones(findFacility("jakarta-2"), baseInput);

  it("produces lower mechanical PUE for liquid-DLC than air", () => {
    const liquid = findFacility("riyadh-1"); // liquid-dlc
    const air = { ...findFacility("jakarta-1"), coolingType: "air" as const };
    const liquidPue = pueBreakdown(liquid, zones, baseInput);
    const airPue = pueBreakdown(air, zones, baseInput);
    expect(liquidPue.mechanicalPUE).toBeLessThan(airPue.mechanicalPUE);
  });

  it("ambient temp >30°C inflates mechanical PUE", () => {
    const f = findFacility("jakarta-2");
    const cool = pueBreakdown(f, zones, { ...baseInput, ambientTempC: 25 });
    const hot = pueBreakdown(f, zones, { ...baseInput, ambientTempC: 38 });
    expect(hot.mechanicalPUE).toBeGreaterThan(cool.mechanicalPUE);
  });

  it("totals are internally consistent (PUE = total / IT)", () => {
    const f = findFacility("jakarta-2");
    const r = pueBreakdown(f, zones, baseInput);
    const computed = r.totalFacilityMW / r.itLoadMW;
    expect(computed).toBeCloseTo(r.pue, 2);
  });
});

describe("M5 · setpointOptimizer", () => {
  it("never proposes inlet > 27°C ASHRAE A1 ceiling", () => {
    const zones = [mkZone({ zone: "Z1", inletTempC: 21 }), mkZone({ zone: "Z2", inletTempC: 24 })];
    const proposals = setpointOptimizer(zones, { ...baseInput, aggressiveness: 1 });
    for (const p of proposals) {
      expect(p.proposed.inletTempC).toBeLessThanOrEqual(27);
    }
  });

  it("aggressive=1 leaves smaller buffer than aggressive=0", () => {
    const zones = [mkZone({ zone: "Z", inletTempC: 21, fanRpmPct: 70 })];
    const aggressive = setpointOptimizer(zones, { ...baseInput, aggressiveness: 1 });
    const safe = setpointOptimizer(zones, { ...baseInput, aggressiveness: 0 });
    expect(aggressive[0].proposed.inletTempC).toBeGreaterThanOrEqual(safe[0].proposed.inletTempC);
  });

  it("hot zones (>safetyTarget+1) get defensive proposal", () => {
    const zones = [mkZone({ zone: "HOT", inletTempC: 27, fanRpmPct: 60 })];
    const proposals = setpointOptimizer(zones, { ...baseInput, aggressiveness: 0.5 });
    expect(proposals[0].proposed.inletTempC).toBeLessThan(27);
    expect(proposals[0].proposed.fanRpmPct).toBeGreaterThan(60);
    expect(proposals[0].rationale).toMatch(/Hot zone/i);
  });

  it("flags A1 violations on the boolean", () => {
    const zones = [mkZone({ zone: "Z", inletTempC: 22 })];
    const proposals = setpointOptimizer(zones, { ...baseInput, aggressiveness: 0.5 });
    expect(proposals[0].withinAshraeA1).toBe(true);
  });
});

describe("M5 · kwhSavings", () => {
  it("returns positive savings when proposed PUE < baseline", () => {
    const baseline = pueBreakdown(findFacility("jakarta-2"), synthesizeZones(findFacility("jakarta-2"), baseInput), baseInput);
    const proposed = { ...baseline, totalFacilityMW: baseline.totalFacilityMW * 0.9 };
    const s = kwhSavings(baseline, proposed, "APAC");
    expect(s.savedkWhPerDay).toBeGreaterThan(0);
    expect(s.savedPct).toBeGreaterThan(0);
    expect(s.annualUSDSaved).toBeGreaterThan(0);
    expect(s.tCO2eAvoidedPerYear).toBeGreaterThan(0);
  });

  it("returns zero savings when proposed PUE = baseline", () => {
    const baseline = pueBreakdown(findFacility("jakarta-2"), synthesizeZones(findFacility("jakarta-2"), baseInput), baseInput);
    const s = kwhSavings(baseline, baseline, "APAC");
    expect(s.savedkWhPerDay).toBe(0);
    expect(s.annualUSDSaved).toBe(0);
  });

  it("uses regional $/MWh pricing", () => {
    const baseline = pueBreakdown(findFacility("jakarta-2"), synthesizeZones(findFacility("jakarta-2"), baseInput), baseInput);
    const proposed = { ...baseline, totalFacilityMW: baseline.totalFacilityMW * 0.9 };
    const apac = kwhSavings(baseline, proposed, "APAC");
    const us = kwhSavings(baseline, proposed, "US");
    expect(apac.pricePerMWhUSD).toBe(95);
    expect(us.pricePerMWhUSD).toBe(65);
    expect(apac.annualUSDSaved).toBeGreaterThan(us.annualUSDSaved);
  });
});

describe("M5 · runCoolingAnalysis", () => {
  it("is deterministic for identical input", () => {
    const a = runCoolingAnalysis(baseInput);
    const b = runCoolingAnalysis(baseInput);
    expect(a.zones).toEqual(b.zones);
    expect(a.baselinePUE).toEqual(b.baselinePUE);
    expect(a.proposals).toEqual(b.proposals);
    expect(a.savings).toEqual(b.savings);
  });

  it("produces all output fields", () => {
    const o = runCoolingAnalysis(baseInput);
    expect(o.zones.length).toBe(6);
    expect(o.proposals.length).toBe(6);
    expect(o.baselinePUE.pue).toBeGreaterThan(1);
    expect(o.savings.baselinekWhPerDay).toBeGreaterThan(0);
    expect(o.cite_ids).toContain("ashrae-tc99-thermal-2021");
  });

  it("rejects unknown facility", () => {
    expect(() => runCoolingAnalysis({ ...baseInput, facilityId: "no-such" })).toThrow(/Unknown facility/);
  });

  it("proposed PUE ≤ baseline PUE for non-trivial scenario", () => {
    const o = runCoolingAnalysis(baseInput);
    expect(o.proposedPUE.pue).toBeLessThanOrEqual(o.baselinePUE.pue);
  });
});
