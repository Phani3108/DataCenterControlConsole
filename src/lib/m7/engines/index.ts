import gpuSpecsJson from "@/data/gpu-specs.json";
import type { GPUSpec } from "@/lib/shared/types";
import type { M7Input, M7Output } from "../types";
import { synthesizeFleet } from "../synth/fleet";
import { utilizationStats } from "./utilizationStats";
import { throttleAnalyzer } from "./throttleAnalyzer";
import { errorAnalyzer } from "./errorAnalyzer";
import { recommender } from "./recommender";

function loadGPUs(): GPUSpec[] {
  return (gpuSpecsJson as unknown as { gpus: GPUSpec[] }).gpus;
}

export function runFleetObservability(input: M7Input): M7Output {
  const gpu = loadGPUs().find((g) => g.sku === input.fleetGpu);
  if (!gpu) throw new Error(`Unknown GPU "${input.fleetGpu}".`);

  const fleet = synthesizeFleet(input, gpu);
  const util = utilizationStats(fleet);
  const throttle = throttleAnalyzer(fleet);
  const errors = errorAnalyzer(fleet, input.windowHours);
  const recommendations = recommender(fleet, util, throttle, errors);

  // Aggregate expected throughput gain — sum of high-priority recs (capped 30).
  const expectedThroughputGainPct = Math.min(
    30,
    recommendations
      .filter((r) => r.priority !== "low")
      .reduce((acc, r) => acc + r.expectedGainPct, 0),
  );

  const blockingFlags: string[] = [];
  if (errors.eccUncorrectedTotal > 0) blockingFlags.push("uncorrected-ecc");
  if (throttle.hotspotRacks.length > 0) blockingFlags.push("thermal-hotspot");
  if (errors.nvlinkAffectedGpus / Math.max(1, fleet.length) > 0.10) blockingFlags.push("nvswitch-degradation");
  if (util.meanSmUtil < 35) blockingFlags.push("fleet-underutilized");

  return {
    input,
    fleet,
    utilization: util,
    throttle,
    errors,
    recommendations,
    expectedThroughputGainPct: round(expectedThroughputGainPct, 1),
    blockingFlags,
    generatedAt: new Date().toISOString(),
    cite_ids: [
      "nvidia-dcgm-docs",
      "nvidia-mig-userguide",
      "nvidia-nvlink-arch",
      "nvidia-ooda-blog-2024",
      "mlperf-training-v4",
    ],
  };
}

export { utilizationStats, throttleAnalyzer, errorAnalyzer, recommender };

function round(x: number, d = 1): number { const p = Math.pow(10, d); return Math.round(x * p) / p; }
