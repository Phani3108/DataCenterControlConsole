import { describe, it, expect } from "vitest";
import gpuSpecsJson from "@/data/gpu-specs.json";
import type { GPUSpec } from "@/lib/shared/types";
import { runFleetObservability, utilizationStats, throttleAnalyzer, errorAnalyzer, recommender } from "../engines";
import { synthesizeFleet } from "../synth/fleet";
import type { GPUTelemetry, M7Input } from "../types";

const GPUS = (gpuSpecsJson as unknown as { gpus: GPUSpec[] }).gpus;
const findGpu = (sku: string) => GPUS.find((g) => g.sku === sku)!;

const baseInput: M7Input = {
  facilityId: "us-tx-1",
  fleetGpu: "B200",
  fleetSize: 256,
  windowHours: 24,
  workloadMix: "training-pretraining",
  stressScenario: "thermal-throttle-row",
};

const mkGpu = (over: Partial<GPUTelemetry>): GPUTelemetry => ({
  gpuId: "x::R001::N1::G0",
  rack: "R001",
  node: "N1",
  smUtilPct: 70,
  memUtilPct: 60,
  powerPct: 70,
  gpuTempC: 70,
  throttleEvents: 0,
  nvlinkErrors: 0,
  eccCorrected: 0,
  eccUncorrected: 0,
  effectiveTFLOPSPct: 70,
  status: "healthy",
  ...over,
});

describe("M7 · utilizationStats", () => {
  it("returns safe defaults for empty fleet", () => {
    const r = utilizationStats([]);
    expect(r.meanSmUtil).toBe(0);
    expect(r.smStdDev).toBe(0);
    expect(r.underutilizedGpus).toBe(0);
  });

  it("computes correct mean / median / percentiles", () => {
    const fleet = Array.from({ length: 100 }, (_, i) => mkGpu({ smUtilPct: i + 1 }));
    const r = utilizationStats(fleet);
    expect(r.meanSmUtil).toBeCloseTo(50.5, 1);
    expect(r.medianSmUtil).toBeGreaterThan(40);
    expect(r.medianSmUtil).toBeLessThan(60);
    expect(r.p10SmUtil).toBeLessThan(20);
    expect(r.p90SmUtil).toBeGreaterThan(80);
  });

  it("counts underutilized + hot + throttled correctly", () => {
    const fleet = [
      mkGpu({ smUtilPct: 20 }),
      mkGpu({ smUtilPct: 30 }),
      mkGpu({ smUtilPct: 80, gpuTempC: 90 }),
      mkGpu({ smUtilPct: 75, throttleEvents: 3 }),
    ];
    const r = utilizationStats(fleet);
    expect(r.underutilizedGpus).toBe(2);
    expect(r.hotGpus).toBe(1);
    expect(r.throttledGpus).toBe(1);
  });
});

describe("M7 · throttleAnalyzer", () => {
  it("flags hotspot rack at >25% throttle share", () => {
    const fleet = [
      mkGpu({ rack: "R001", throttleEvents: 8 }),
      mkGpu({ rack: "R001", throttleEvents: 5 }),
      mkGpu({ rack: "R002", throttleEvents: 1 }),
      mkGpu({ rack: "R003", throttleEvents: 2 }),
    ];
    const r = throttleAnalyzer(fleet);
    expect(r.hotspotRacks).toContain("R001");
    expect(r.totalEvents).toBe(16);
  });

  it("identifies the worst node by event count", () => {
    const fleet = [
      mkGpu({ rack: "R001", node: "N1", throttleEvents: 2 }),
      mkGpu({ rack: "R002", node: "N3", throttleEvents: 12 }),
    ];
    const r = throttleAnalyzer(fleet);
    expect(r.worstNodeId).toBe("R002::N3");
  });
});

describe("M7 · errorAnalyzer", () => {
  it("collects drain candidates for uncorrected ECC", () => {
    const fleet = [
      mkGpu({ gpuId: "g1", eccUncorrected: 1 }),
      mkGpu({ gpuId: "g2", eccUncorrected: 0 }),
      mkGpu({ gpuId: "g3", eccUncorrected: 2 }),
    ];
    const r = errorAnalyzer(fleet, 24);
    expect(r.drainCandidates).toContain("g1");
    expect(r.drainCandidates).toContain("g3");
    expect(r.drainCandidates).not.toContain("g2");
    expect(r.eccUncorrectedTotal).toBe(3);
  });

  it("counts NVLink-affected GPUs at >50 errors", () => {
    const fleet = [
      mkGpu({ nvlinkErrors: 60 }),
      mkGpu({ nvlinkErrors: 100 }),
      mkGpu({ nvlinkErrors: 5 }),
    ];
    const r = errorAnalyzer(fleet, 24);
    expect(r.nvlinkAffectedGpus).toBe(2);
    expect(r.nvlinkErrorsTotal).toBe(165);
  });
});

describe("M7 · recommender", () => {
  it("emits drain (high priority) for uncorrected ECC", () => {
    const fleet = [mkGpu({ eccUncorrected: 1 })];
    const util = utilizationStats(fleet);
    const throttle = throttleAnalyzer(fleet);
    const errors = errorAnalyzer(fleet, 24);
    const recs = recommender(fleet, util, throttle, errors);
    expect(recs[0].kind).toBe("drain");
    expect(recs[0].priority).toBe("high");
  });

  it("emits queue + rebalance-mig when fleet is underutilized", () => {
    const fleet = Array.from({ length: 40 }, () => mkGpu({ smUtilPct: 20 }));
    const util = utilizationStats(fleet);
    const throttle = throttleAnalyzer(fleet);
    const errors = errorAnalyzer(fleet, 24);
    const recs = recommender(fleet, util, throttle, errors);
    expect(recs.some((r) => r.kind === "queue")).toBe(true);
    expect(recs.some((r) => r.kind === "rebalance-mig")).toBe(true);
  });

  it("sorts by priority descending then expected gain", () => {
    const fleet = [mkGpu({ eccUncorrected: 1, rack: "R001" })];
    const util = utilizationStats(fleet);
    const throttle = throttleAnalyzer(fleet);
    const errors = errorAnalyzer(fleet, 24);
    const recs = recommender(fleet, util, throttle, errors);
    for (let i = 1; i < recs.length; i++) {
      const prev = recs[i - 1];
      const cur = recs[i];
      const prevScore = (prev.priority === "high" ? 30 : prev.priority === "med" ? 20 : 10) + prev.expectedGainPct;
      const curScore = (cur.priority === "high" ? 30 : cur.priority === "med" ? 20 : 10) + cur.expectedGainPct;
      expect(prevScore).toBeGreaterThanOrEqual(curScore);
    }
  });
});

describe("M7 · runFleetObservability", () => {
  it("is deterministic for identical input", () => {
    const a = runFleetObservability(baseInput);
    const b = runFleetObservability(baseInput);
    expect(a.utilization).toEqual(b.utilization);
    expect(a.throttle).toEqual(b.throttle);
    expect(a.recommendations.length).toBe(b.recommendations.length);
  });

  it("thermal-throttle-row scenario produces hotspot rack + recs", () => {
    const o = runFleetObservability(baseInput);
    expect(o.throttle.hotspotRacks.length).toBeGreaterThan(0);
    expect(o.recommendations.some((r) => r.kind === "migrate")).toBe(true);
  });

  it("ecc-spike scenario yields uncorrected-ecc blocking flag (when uncorrected fires)", () => {
    const o = runFleetObservability({ ...baseInput, stressScenario: "ecc-spike", fleetSize: 512 });
    if (o.errors.eccUncorrectedTotal > 0) {
      expect(o.blockingFlags).toContain("uncorrected-ecc");
    }
    expect(o.errors.eccCorrectedTotal).toBeGreaterThan(0);
  });

  it("underutilization scenario flags fleet-underutilized when mean falls below 35", () => {
    const o = runFleetObservability({ ...baseInput, stressScenario: "underutilization" });
    if (o.utilization.meanSmUtil < 35) {
      expect(o.blockingFlags).toContain("fleet-underutilized");
    }
    expect(o.utilization.meanSmUtil).toBeLessThan(70);
  });

  it("rejects unknown GPU", () => {
    expect(() => runFleetObservability({ ...baseInput, fleetGpu: "X100" as never })).toThrow(/Unknown GPU/);
  });
});

describe("M7 · synthesizeFleet", () => {
  it("respects requested fleet size", () => {
    const fleet = synthesizeFleet({ ...baseInput, fleetSize: 64 }, findGpu("B200"));
    expect(fleet.length).toBe(64);
  });

  it("baseline workload mix changes mean utilization", () => {
    const inf = synthesizeFleet({ ...baseInput, workloadMix: "inference-batch", stressScenario: "none" }, findGpu("B200"));
    const tr = synthesizeFleet({ ...baseInput, workloadMix: "training-pretraining", stressScenario: "none" }, findGpu("B200"));
    const infMean = inf.reduce((a, b) => a + b.smUtilPct, 0) / inf.length;
    const trMean = tr.reduce((a, b) => a + b.smUtilPct, 0) / tr.length;
    expect(trMean).toBeGreaterThan(infMean);
  });
});
