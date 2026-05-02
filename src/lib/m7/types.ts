/**
 * M7 · GPU Fleet Observability — types.
 *
 * NVIDIA-style OODA loop (Observe / Orient / Decide / Act) over a
 * synthetic GPU fleet. Engines compute utilization stats, throttle
 * incidence, NVLink/NVSwitch error rates, and ECC counts; a recommender
 * ranks queue / scale / migrate actions per rack.
 *
 * Pattern reference: NVIDIA DCGM (Data Center GPU Manager), Multi-Instance
 * GPU (MIG) user guide, and the OODA-loop tech-blog framework.
 */
import type { GPUSku } from "@/lib/shared/types";

export interface M7Input {
  facilityId: string;
  /** Which GPU SKU dominates the fleet snapshot. */
  fleetGpu: GPUSku;
  /** Number of GPUs in the fleet snapshot (200–10000 typical). */
  fleetSize: number;
  /** Hours of telemetry to summarize (default 24). */
  windowHours: number;
  /** Workload mix used to model the synthetic baseline. */
  workloadMix: "training-pretraining" | "training-finetune" | "inference-batch" | "mixed";
  /** Stress event applied to the synthetic fleet. */
  stressScenario?: "none" | "thermal-throttle-row" | "nvswitch-degraded" | "ecc-spike" | "underutilization";
}

export interface GPUTelemetry {
  gpuId: string;                          // "fac::rack::node::gpu" composite
  rack: string;
  node: string;
  /** Avg GPU SM utilization 0..100 over window. */
  smUtilPct: number;
  /** Avg memory utilization 0..100. */
  memUtilPct: number;
  /** Achieved power vs rated TDP, percent. */
  powerPct: number;
  /** Avg GPU temp °C (junction). */
  gpuTempC: number;
  /** Number of thermal-throttle events in the window. */
  throttleEvents: number;
  /** Sum of NVLink errors (corrected + fatal). */
  nvlinkErrors: number;
  /** ECC corrected errors. */
  eccCorrected: number;
  /** ECC uncorrected errors (rare; >0 = action). */
  eccUncorrected: number;
  /** Effective throughput (TFLOPs achieved / TFLOPs rated). */
  effectiveTFLOPSPct: number;
  /** Status assigned by analyzer. */
  status: "healthy" | "underutilized" | "throttled" | "degraded" | "failing";
}

export interface UtilizationStats {
  meanSmUtil: number;
  medianSmUtil: number;
  p10SmUtil: number;
  p90SmUtil: number;
  meanMemUtil: number;
  /** Standard deviation of SM utilization across fleet. */
  smStdDev: number;
  underutilizedGpus: number;              // smUtil < 35%
  hotGpus: number;                        // gpuTempC > 84
  throttledGpus: number;
  factors: Record<string, number>;
  cite_ids: string[];
}

export interface ThrottleReport {
  totalEvents: number;
  affectedGpus: number;
  /** Rack ids that contributed >25% of throttle events. */
  hotspotRacks: string[];
  worstNodeId: string | null;
  factors: Record<string, number | string>;
  cite_ids: string[];
}

export interface ErrorReport {
  nvlinkErrorsTotal: number;
  nvlinkAffectedGpus: number;
  eccCorrectedTotal: number;
  eccUncorrectedTotal: number;
  /** GPU ids with uncorrected ECC — must drain. */
  drainCandidates: string[];
  /** Estimated retry-rate cost in lost throughput hours. */
  lostThroughputHours: number;
  cite_ids: string[];
}

export type Recommendation =
  | { kind: "queue"; gpuIds: string[]; reason: string; expectedGainPct: number; priority: "low" | "med" | "high"; cite_ids: string[] }
  | { kind: "scale-up"; rack: string; addNodes: number; reason: string; expectedGainPct: number; priority: "low" | "med" | "high"; cite_ids: string[] }
  | { kind: "migrate"; gpuIds: string[]; targetRack: string; reason: string; expectedGainPct: number; priority: "low" | "med" | "high"; cite_ids: string[] }
  | { kind: "drain"; gpuIds: string[]; reason: string; expectedGainPct: number; priority: "low" | "med" | "high"; cite_ids: string[] }
  | { kind: "rebalance-mig"; rack: string; reason: string; expectedGainPct: number; priority: "low" | "med" | "high"; cite_ids: string[] };

export interface M7Output {
  input: M7Input;
  fleet: GPUTelemetry[];
  utilization: UtilizationStats;
  throttle: ThrottleReport;
  errors: ErrorReport;
  recommendations: Recommendation[];
  expectedThroughputGainPct: number;
  blockingFlags: string[];
  generatedAt: string;
  cite_ids: string[];
}
