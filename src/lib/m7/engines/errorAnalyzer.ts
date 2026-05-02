import type { ErrorReport, GPUTelemetry } from "../types";

const NVLINK_ERROR_PER_HOUR_TFLOPS_LOSS = 0.002; // 0.2% throughput per hr per error

export function errorAnalyzer(fleet: GPUTelemetry[], windowHours: number): ErrorReport {
  const nvlinkErrorsTotal = fleet.reduce((acc, g) => acc + g.nvlinkErrors, 0);
  const nvlinkAffected = fleet.filter((g) => g.nvlinkErrors > 50).length;
  const eccCorrected = fleet.reduce((acc, g) => acc + g.eccCorrected, 0);
  const eccUncorrected = fleet.reduce((acc, g) => acc + g.eccUncorrected, 0);
  const drainCandidates = fleet.filter((g) => g.eccUncorrected > 0).map((g) => g.gpuId);

  const lostThroughputHours =
    Math.round(nvlinkErrorsTotal * NVLINK_ERROR_PER_HOUR_TFLOPS_LOSS * windowHours);

  return {
    nvlinkErrorsTotal,
    nvlinkAffectedGpus: nvlinkAffected,
    eccCorrectedTotal: eccCorrected,
    eccUncorrectedTotal: eccUncorrected,
    drainCandidates,
    lostThroughputHours,
    cite_ids: ["nvidia-dcgm-docs", "nvidia-nvlink-arch"],
  };
}
