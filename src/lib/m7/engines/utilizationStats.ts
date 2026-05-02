import type { GPUTelemetry, UtilizationStats } from "../types";

const UNDER_UTILIZED_THRESHOLD = 35;
const HOT_TEMP_C = 84;

export function utilizationStats(fleet: GPUTelemetry[]): UtilizationStats {
  if (fleet.length === 0) {
    return {
      meanSmUtil: 0, medianSmUtil: 0, p10SmUtil: 0, p90SmUtil: 0, meanMemUtil: 0,
      smStdDev: 0, underutilizedGpus: 0, hotGpus: 0, throttledGpus: 0,
      factors: { fleetSize: 0 }, cite_ids: ["nvidia-dcgm-docs"],
    };
  }

  const smArr = fleet.map((g) => g.smUtilPct).sort((a, b) => a - b);
  const memArr = fleet.map((g) => g.memUtilPct);

  const meanSm = avg(smArr);
  const meanMem = avg(memArr);
  const medianSm = smArr[Math.floor(smArr.length / 2)];
  const p10 = smArr[Math.floor(smArr.length * 0.1)];
  const p90 = smArr[Math.floor(smArr.length * 0.9)];
  const variance = smArr.reduce((acc, v) => acc + (v - meanSm) ** 2, 0) / smArr.length;
  const std = Math.sqrt(variance);

  const underutilized = fleet.filter((g) => g.smUtilPct < UNDER_UTILIZED_THRESHOLD).length;
  const hot = fleet.filter((g) => g.gpuTempC > HOT_TEMP_C).length;
  const throttled = fleet.filter((g) => g.throttleEvents > 0).length;

  return {
    meanSmUtil: round(meanSm, 1),
    medianSmUtil: round(medianSm, 1),
    p10SmUtil: round(p10, 1),
    p90SmUtil: round(p90, 1),
    meanMemUtil: round(meanMem, 1),
    smStdDev: round(std, 1),
    underutilizedGpus: underutilized,
    hotGpus: hot,
    throttledGpus: throttled,
    factors: {
      fleetSize: fleet.length,
      underUtilThreshold: UNDER_UTILIZED_THRESHOLD,
      hotTempThresholdC: HOT_TEMP_C,
    },
    cite_ids: ["nvidia-dcgm-docs", "mlperf-training-v4"],
  };
}

function avg(xs: number[]): number { return xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length); }
function round(x: number, d = 1): number { const p = Math.pow(10, d); return Math.round(x * p) / p; }
