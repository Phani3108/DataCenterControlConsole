import type { GPUSpec } from "@/lib/shared/types";
import type { GPUTelemetry, M7Input } from "../types";

/**
 * Synthetic GPU-fleet telemetry generator.
 *
 * Produces a per-GPU snapshot for a given facility + workload mix.
 * A `stressScenario` perturbs a subset of GPUs so the analyzer + agents
 * have something interesting to talk about. Deterministic on input hash.
 */
const STATUS_THRESHOLDS = {
  underutilized: 35,
  throttledTempC: 84,
};

function seedFn(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 100000) / 100000;
  };
}

function baselineUtil(mix: M7Input["workloadMix"]): { sm: number; mem: number; power: number } {
  switch (mix) {
    case "training-pretraining": return { sm: 88, mem: 80, power: 92 };
    case "training-finetune": return { sm: 70, mem: 65, power: 78 };
    case "inference-batch": return { sm: 55, mem: 45, power: 60 };
    case "mixed":
    default: return { sm: 65, mem: 55, power: 70 };
  }
}

function statusOf(t: Omit<GPUTelemetry, "status">): GPUTelemetry["status"] {
  if (t.eccUncorrected > 0) return "failing";
  if (t.nvlinkErrors > 50) return "degraded";
  if (t.throttleEvents > 5 || t.gpuTempC > STATUS_THRESHOLDS.throttledTempC) return "throttled";
  if (t.smUtilPct < STATUS_THRESHOLDS.underutilized) return "underutilized";
  return "healthy";
}

export function synthesizeFleet(input: M7Input, gpu: GPUSpec): GPUTelemetry[] {
  const rng = seedFn(`${input.facilityId}::${input.fleetGpu}::${input.fleetSize}::${input.workloadMix}::${input.stressScenario ?? "none"}`);
  const base = baselineUtil(input.workloadMix);
  const racksCount = Math.max(4, Math.ceil(input.fleetSize / Math.max(1, gpu.systemCount * 4)));
  const result: GPUTelemetry[] = [];

  // Mark a stress region.
  const stressRack = `R${String(Math.floor(rng() * racksCount) + 1).padStart(3, "0")}`;
  const stressNodeOffset = Math.floor(rng() * 4);

  for (let i = 0; i < input.fleetSize; i++) {
    const rackIdx = Math.floor(i / Math.max(1, gpu.systemCount * 4)) + 1;
    const rack = `R${String(rackIdx).padStart(3, "0")}`;
    const nodeIdx = Math.floor((i / gpu.systemCount) % 4);
    const node = `N${nodeIdx + 1}`;
    const gpuId = `${input.facilityId}::${rack}::${node}::G${i % gpu.systemCount}`;

    let smUtil = base.sm + (rng() - 0.5) * 10;
    let memUtil = base.mem + (rng() - 0.5) * 10;
    let powerPct = base.power + (rng() - 0.5) * 6;
    let gpuTempC = 65 + (powerPct / 100) * 18 + (rng() - 0.5) * 3;
    let throttleEvents = 0;
    let nvlinkErrors = Math.round(rng() * 4);
    let eccCorrected = Math.round(rng() * 6);
    let eccUncorrected = 0;

    // Apply stress
    if (input.stressScenario === "thermal-throttle-row" && rack === stressRack) {
      gpuTempC += 12 + rng() * 4;
      throttleEvents += 6 + Math.floor(rng() * 8);
      smUtil = Math.max(20, smUtil - 18);
      powerPct = Math.max(50, powerPct - 12);
    }
    if (input.stressScenario === "nvswitch-degraded" && rack === stressRack && nodeIdx === stressNodeOffset) {
      nvlinkErrors += 60 + Math.floor(rng() * 80);
      smUtil = Math.max(35, smUtil - 12);
    }
    if (input.stressScenario === "ecc-spike" && rack === stressRack) {
      eccCorrected += 80 + Math.floor(rng() * 40);
      if (rng() < 0.05) eccUncorrected += 1;
    }
    if (input.stressScenario === "underutilization") {
      smUtil = Math.max(8, smUtil * (0.4 + rng() * 0.2));
      memUtil = Math.max(8, memUtil * (0.4 + rng() * 0.2));
      powerPct = Math.max(30, powerPct * 0.6);
    }

    smUtil = clamp(round(smUtil, 1), 0, 100);
    memUtil = clamp(round(memUtil, 1), 0, 100);
    powerPct = clamp(round(powerPct, 1), 0, 100);
    gpuTempC = clamp(round(gpuTempC, 1), 35, 105);

    const effectivePct = clamp(round((smUtil / 100) * (1 - throttleEvents * 0.04) * (1 - nvlinkErrors / 800), 3) * 100, 0, 100);

    const partial: Omit<GPUTelemetry, "status"> = {
      gpuId,
      rack,
      node,
      smUtilPct: smUtil,
      memUtilPct: memUtil,
      powerPct,
      gpuTempC,
      throttleEvents,
      nvlinkErrors,
      eccCorrected,
      eccUncorrected,
      effectiveTFLOPSPct: round(effectivePct, 1),
    };
    result.push({ ...partial, status: statusOf(partial) });
  }

  return result;
}

function clamp(x: number, lo: number, hi: number): number { return Math.max(lo, Math.min(hi, x)); }
function round(x: number, d = 1): number { const p = Math.pow(10, d); return Math.round(x * p) / p; }
