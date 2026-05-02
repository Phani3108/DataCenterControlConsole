import type {
  ErrorReport,
  GPUTelemetry,
  Recommendation,
  ThrottleReport,
  UtilizationStats,
} from "../types";

/**
 * OODA-loop recommender (Observe → Orient → Decide → Act).
 *
 * Inputs are the per-fleet engine outputs. Output is a ranked list of
 * concrete actions: queue (defer workload), scale-up (add nodes),
 * migrate (move workload off bad rack), drain (mark GPU unsafe), or
 * rebalance-mig (split MIG partitions to absorb idle capacity).
 */
export function recommender(
  fleet: GPUTelemetry[],
  util: UtilizationStats,
  throttle: ThrottleReport,
  errors: ErrorReport,
): Recommendation[] {
  const recs: Recommendation[] = [];

  // 1. Drain — uncorrected ECC = unsafe to keep in service.
  if (errors.drainCandidates.length > 0) {
    recs.push({
      kind: "drain",
      gpuIds: errors.drainCandidates,
      reason: `${errors.drainCandidates.length} GPUs reported uncorrected ECC errors. NVIDIA DCGM guidance: drain before retry.`,
      expectedGainPct: 4,
      priority: "high",
      cite_ids: ["nvidia-dcgm-docs"],
    });
  }

  // 2. Migrate off thermal hotspot rack.
  for (const rack of throttle.hotspotRacks) {
    const rackGpus = fleet.filter((g) => g.rack === rack && g.throttleEvents > 0);
    if (rackGpus.length === 0) continue;
    recs.push({
      kind: "migrate",
      gpuIds: rackGpus.map((g) => g.gpuId),
      targetRack: pickCoolerRack(fleet, rack),
      reason: `Rack ${rack} accounts for >25% of throttle events (${throttle.totalEvents} total). Migrate to a cooler rack to recover throughput.`,
      expectedGainPct: 6,
      priority: "high",
      cite_ids: ["nvidia-dcgm-docs", "ashrae-tc99-thermal-2021"],
    });
  }

  // 3. NVLink-degraded nodes — propose migrate at lower priority.
  const nvlinkDegradedGpus = fleet.filter((g) => g.nvlinkErrors > 50);
  if (nvlinkDegradedGpus.length > 0) {
    const racks = Array.from(new Set(nvlinkDegradedGpus.map((g) => g.rack)));
    for (const r of racks) {
      const candidates = nvlinkDegradedGpus.filter((g) => g.rack === r).map((g) => g.gpuId);
      recs.push({
        kind: "migrate",
        gpuIds: candidates,
        targetRack: pickCoolerRack(fleet, r),
        reason: `Rack ${r} has ${candidates.length} GPUs with elevated NVLink errors (>50). NVSwitch likely degraded — drain & RMA path recommended.`,
        expectedGainPct: 5,
        priority: "med",
        cite_ids: ["nvidia-nvlink-arch", "nvidia-dcgm-docs"],
      });
    }
  }

  // 4. Underutilized fleet → rebalance MIG partitions / queue more work.
  if (util.underutilizedGpus / Math.max(1, fleet.length) > 0.25) {
    const racks = Array.from(new Set(fleet.filter((g) => g.smUtilPct < 35).map((g) => g.rack))).slice(0, 4);
    for (const r of racks) {
      recs.push({
        kind: "rebalance-mig",
        rack: r,
        reason: `Rack ${r} fleet running at ${util.meanSmUtil.toFixed(0)}% mean SM utilization. Split into MIG instances and queue inference workloads to fill the gap.`,
        expectedGainPct: 3,
        priority: "med",
        cite_ids: ["nvidia-mig-userguide", "mlperf-training-v4"],
      });
    }
    recs.push({
      kind: "queue",
      gpuIds: fleet.filter((g) => g.smUtilPct < 35).map((g) => g.gpuId).slice(0, 64),
      reason: `${util.underutilizedGpus} GPUs at <35% SM util. Queue additional jobs from backlog to hit 80%+ utilization target.`,
      expectedGainPct: 8,
      priority: "high",
      cite_ids: ["nvidia-ooda-blog-2024", "mlperf-training-v4"],
    });
  }

  // 5. Capacity-tight: add nodes if hot+throttled GPUs exceed 10% and no underutilization.
  if ((util.hotGpus + util.throttledGpus) / Math.max(1, fleet.length) > 0.10 && util.underutilizedGpus < fleet.length * 0.1) {
    const heaviestRack = pickHottestRack(fleet);
    recs.push({
      kind: "scale-up",
      rack: heaviestRack,
      addNodes: 2,
      reason: `Sustained thermal pressure with no underutilized peers — capacity ceiling reached. Add 2 nodes (or move workload).`,
      expectedGainPct: 5,
      priority: "low",
      cite_ids: ["nvidia-ooda-blog-2024"],
    });
  }

  return recs.sort((a, b) => priorityScore(b) - priorityScore(a));
}

function priorityScore(r: Recommendation): number {
  return (r.priority === "high" ? 30 : r.priority === "med" ? 20 : 10) + r.expectedGainPct;
}

function pickCoolerRack(fleet: GPUTelemetry[], hot: string): string {
  const byRack: Record<string, { sumTemp: number; n: number }> = {};
  for (const g of fleet) {
    if (g.rack === hot) continue;
    const e = (byRack[g.rack] ??= { sumTemp: 0, n: 0 });
    e.sumTemp += g.gpuTempC;
    e.n += 1;
  }
  let best = hot;
  let bestAvg = Infinity;
  for (const [r, e] of Object.entries(byRack)) {
    const a = e.sumTemp / e.n;
    if (a < bestAvg) {
      bestAvg = a;
      best = r;
    }
  }
  return best;
}

function pickHottestRack(fleet: GPUTelemetry[]): string {
  const byRack: Record<string, number> = {};
  for (const g of fleet) byRack[g.rack] = (byRack[g.rack] ?? 0) + g.gpuTempC;
  let hottest = fleet[0]?.rack ?? "R001";
  let max = -Infinity;
  for (const [r, t] of Object.entries(byRack)) {
    if (t > max) { max = t; hottest = r; }
  }
  return hottest;
}
