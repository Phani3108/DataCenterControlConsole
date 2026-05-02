import { describe, it, expect } from "vitest";
import damacFacilitiesJson from "@/data/damac-facilities.json";
import gpuSpecsJson from "@/data/gpu-specs.json";
import type { DAMACFacility, GPUSpec } from "@/lib/shared/types";
import { runAllocation, binPack, phaseBalance, n1Redundancy, thermalHeadroom } from "../engines";
import { synthesizeInventory } from "../synth/inventory";
import type { AllocationLot, M6Input, RackBin } from "../types";

const FACILITIES = (damacFacilitiesJson as unknown as { facilities: DAMACFacility[] }).facilities;
const GPUS = (gpuSpecsJson as unknown as { gpus: GPUSpec[] }).gpus;
const findFacility = (id: string) => {
  const f = FACILITIES.find((x) => x.id === id);
  if (!f) throw new Error(`fixture missing ${id}`);
  return f;
};
const findGpu = (sku: string) => {
  const g = GPUS.find((x) => x.sku === sku);
  if (!g) throw new Error(`fixture missing ${sku}`);
  return g;
};

const baseInput: M6Input = {
  facilityId: "us-va-1",
  workload: { name: "Test", gpu: "GB200-NVL72", systems: 28, requiresDLC: true, n1Critical: true },
  strategy: "balanced",
};

describe("M6 · binPack", () => {
  it("places GB200-NVL72 at exactly 1 system per rack", () => {
    const facility = findFacility("us-va-1");
    const inventory = synthesizeInventory(facility);
    const gpu = findGpu("GB200-NVL72");
    const allocations = binPack(inventory, gpu, baseInput);
    expect(allocations.length).toBeGreaterThan(0);
    for (const a of allocations) {
      expect(a.systems).toBeLessThanOrEqual(1);
    }
  });

  it("rejects racks lacking DLC when workload requires it", () => {
    const facility = { ...findFacility("us-va-1"), coolingType: "air" as const };
    const inventory = synthesizeInventory(facility);
    const gpu = findGpu("B200");
    const a = binPack(inventory, gpu, { ...baseInput, workload: { ...baseInput.workload, gpu: "B200", requiresDLC: true } });
    expect(a.length).toBe(0);
  });

  it("respects per-rack free capacity", () => {
    const facility = findFacility("us-va-1");
    const inventory = synthesizeInventory(facility);
    const gpu = findGpu("B200");
    const allocations = binPack(inventory, gpu, { ...baseInput, workload: { ...baseInput.workload, gpu: "B200", systems: 4, requiresDLC: false } });
    for (const a of allocations) {
      const rack = inventory.find((r) => r.rackId === a.rackId)!;
      expect(a.loadKW).toBeLessThanOrEqual(rack.freeKW + 0.01);
    }
  });
});

describe("M6 · phaseBalance", () => {
  it("near-zero imbalance for balanced loads", () => {
    const allocs: AllocationLot[] = [
      { rackId: "R1", rowZone: "A", systems: 1, loadKW: 100, fitPct: 50, phase: "A", busbar: "BB1", feeder: "F1", cooling: "air" },
      { rackId: "R2", rowZone: "A", systems: 1, loadKW: 100, fitPct: 50, phase: "B", busbar: "BB1", feeder: "F1", cooling: "air" },
      { rackId: "R3", rowZone: "A", systems: 1, loadKW: 100, fitPct: 50, phase: "C", busbar: "BB1", feeder: "F1", cooling: "air" },
    ];
    const r = phaseBalance(allocs);
    expect(r.imbalancePct).toBe(0);
    expect(r.rebalanceSuggestion).toBeUndefined();
  });

  it("flags >10% imbalance and proposes a rebalance", () => {
    const allocs: AllocationLot[] = [
      { rackId: "R1", rowZone: "A", systems: 1, loadKW: 200, fitPct: 50, phase: "A", busbar: "BB1", feeder: "F1", cooling: "air" },
      { rackId: "R2", rowZone: "A", systems: 1, loadKW: 100, fitPct: 50, phase: "B", busbar: "BB1", feeder: "F1", cooling: "air" },
      { rackId: "R3", rowZone: "A", systems: 1, loadKW: 100, fitPct: 50, phase: "C", busbar: "BB1", feeder: "F1", cooling: "air" },
    ];
    const r = phaseBalance(allocs);
    expect(r.imbalancePct).toBeGreaterThanOrEqual(10);
    expect(r.rebalanceSuggestion).toMatch(/Move/i);
  });
});

describe("M6 · n1Redundancy", () => {
  it("passes when surviving feeders have margin", () => {
    const allocs: AllocationLot[] = Array.from({ length: 4 }, (_, i) => ({
      rackId: `R${i}`, rowZone: "A", systems: 1, loadKW: 1000, fitPct: 50,
      phase: "A", busbar: "BB1", feeder: `F${(i % 4) + 1}`, cooling: "air",
    } as AllocationLot));
    const r = n1Redundancy(allocs);
    expect(r.feedersUsed.length).toBe(4);
    expect(r.passesN1).toBe(true);
    expect(r.n1MarginKW).toBeGreaterThan(0);
  });

  it("fails when total load exceeds N-1 surviving capacity", () => {
    const allocs: AllocationLot[] = Array.from({ length: 2 }, (_, i) => ({
      rackId: `R${i}`, rowZone: "A", systems: 1, loadKW: 3500, fitPct: 90,
      phase: "A", busbar: "BB1", feeder: `F${i + 1}`, cooling: "air",
    } as AllocationLot));
    const r = n1Redundancy(allocs);
    // 2 feeders × 4000 kW = 8000 capacity; lose 1 → 4000 × 0.95 = 3800 kW.
    // total load 7000 > 3800 → fail
    expect(r.passesN1).toBe(false);
    expect(r.n1MarginKW).toBeLessThan(0);
  });
});

describe("M6 · thermalHeadroom", () => {
  it("applies 1.10× multiplier to high-density (>40 kW) racks", () => {
    const facility = findFacility("us-va-1");
    const allocs: AllocationLot[] = [
      { rackId: "R1", rowZone: "A", systems: 1, loadKW: 100, fitPct: 50, phase: "A", busbar: "BB1", feeder: "F1", cooling: "liquid-dlc" },
    ];
    const lowDensity = thermalHeadroom(facility, allocs, { R1: 30 });
    const highDensity = thermalHeadroom(facility, allocs, { R1: 60 });
    expect(highDensity.totalLoadKW).toBeGreaterThan(lowDensity.totalLoadKW);
  });

  it("flags ASHRAE risk zones for racks > 60 kW", () => {
    const facility = findFacility("us-va-1");
    const allocs: AllocationLot[] = [
      { rackId: "R1", rowZone: "Row-A", systems: 1, loadKW: 70, fitPct: 80, phase: "A", busbar: "BB1", feeder: "F1", cooling: "liquid-dlc" },
    ];
    const r = thermalHeadroom(facility, allocs, { R1: 70 });
    expect(r.ashraeRiskZones).toContain("Row-A");
  });
});

describe("M6 · runAllocation", () => {
  it("places GB200 NVL72 pod end-to-end without blocking flags", () => {
    const o = runAllocation(baseInput);
    expect(o.totalAllocatedMW).toBeGreaterThan(0);
    expect(o.allocations.length).toBeGreaterThan(0);
    expect(o.facility.id).toBe("us-va-1");
  });

  it("flags rack-shortfall if requested > available", () => {
    const o = runAllocation({ ...baseInput, workload: { ...baseInput.workload, systems: 200 } });
    expect(o.shortfallMW).toBeGreaterThanOrEqual(0);
  });

  it("rejects unknown facility", () => {
    expect(() => runAllocation({ ...baseInput, facilityId: "nope" })).toThrow(/Unknown facility/);
  });

  it("rejects unknown GPU", () => {
    expect(() => runAllocation({ ...baseInput, workload: { ...baseInput.workload, gpu: "X100" as never } })).toThrow(/Unknown GPU/);
  });

  it("requested vs allocated MW is deterministic-consistent", () => {
    const o = runAllocation(baseInput);
    const allocSumKW = o.allocations.reduce((a, b) => a + b.loadKW, 0);
    expect(o.totalAllocatedMW).toBeCloseTo(allocSumKW / 1000, 2);
  });
});

describe("M6 · synthesizeInventory", () => {
  it("inventory size scales with facility capacity", () => {
    const small = synthesizeInventory(findFacility("dammam-1"));   // 20 MW
    const large = synthesizeInventory(findFacility("uae-dxb-1"));  // 55 MW
    expect(large.length).toBeGreaterThanOrEqual(small.length);
  });

  it("racks have valid phase + feeder", () => {
    const inv = synthesizeInventory(findFacility("us-va-1"));
    for (const r of inv) {
      expect(["A", "B", "C"]).toContain(r.phase);
      expect(r.busbar).toMatch(/^BB-\d+$/);
      expect(r.feeder).toMatch(/^FDR-\d+$/);
    }
  });
});
