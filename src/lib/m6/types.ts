/**
 * M6 · Power & Rack Capacity Allocator — types.
 *
 * Workload-aware allocator: takes a customer workload (cluster MW, GPU SKU,
 * cooling preference) and a chosen DAMAC facility, runs deterministic
 * bin-packing across the rack inventory, validates 3-phase balance and
 * NERC/FERC N-1 redundancy, and confirms the cooling envelope still has
 * thermal headroom.
 *
 * Pattern reference: Microsoft's AI-driven workload-placement work and
 * Open Compute Project's Open Rack v3 power envelope (busbar capacity
 * 33 kW per ORv3 zone).
 */
import type { DAMACFacility, GPUSku } from "@/lib/shared/types";

export interface M6Input {
  facilityId: string;
  workload: {
    name: string;
    gpu: GPUSku;
    /** Number of GPU systems requested. */
    systems: number;
    /** Per-system MW (~system TDP ÷ 1000). Engine recomputes from gpu specs. */
    desiredMW?: number;
    /** Whether the workload requires liquid-DLC cooling for sustained perf. */
    requiresDLC: boolean;
    /** Whether the workload is N+1 critical (fintech, public sector). */
    n1Critical: boolean;
  };
  /** Optional override of allocation strategy. */
  strategy?: "compact" | "balanced" | "spread";
}

export interface RackBin {
  rackId: string;
  rowZone: string;                      // "Row-A1", "Row-B3", etc.
  capacityKW: number;                   // ORv3 envelope
  freeKW: number;                       // remaining headroom
  phase: "A" | "B" | "C";
  busbar: string;                       // "BB-1" .. "BB-4"
  cooling: "air" | "liquid-dlc" | "immersion" | "hybrid";
  feeder: string;                       // "FDR-1A" etc, for N+1 grouping
}

export interface AllocationLot {
  rackId: string;
  rowZone: string;
  systems: number;                      // GPU systems placed in this rack
  loadKW: number;
  fitPct: number;                       // 0..100 — how full the rack is post-placement
  phase: "A" | "B" | "C";
  busbar: string;
  feeder: string;
  cooling: RackBin["cooling"];
}

export interface PhaseBalance {
  totalKW: number;
  perPhaseKW: { A: number; B: number; C: number };
  imbalancePct: number;                 // (max-min)/avg × 100; <10% per IEEE 519
  rebalanceSuggestion?: string;
}

export interface RedundancyReport {
  feedersUsed: string[];
  feederLoads: Record<string, number>;
  /** Worst-case feeder load × 1.0 — must still be < total capacity − N-1 reserve. */
  worstCaseLoadKW: number;
  totalFeederCapacityKW: number;
  n1MarginKW: number;
  passesN1: boolean;
  /** IEEE 3006.7 reliability summary string. */
  reliabilitySummary: string;
}

export interface ThermalHeadroomReport {
  totalLoadKW: number;
  facilityCoolingCapacityKW: number;
  /** Mechanical cooling headroom, MW. Negative = undersized. */
  thermalMarginKW: number;
  ashraeRiskZones: string[];
  passesEnvelope: boolean;
}

export interface M6Output {
  input: M6Input;
  facility: DAMACFacility;
  totalRequestedMW: number;
  totalAllocatedMW: number;
  shortfallMW: number;
  rackInventory: RackBin[];
  allocations: AllocationLot[];
  phaseBalance: PhaseBalance;
  redundancy: RedundancyReport;
  thermal: ThermalHeadroomReport;
  blockingFlags: string[];
  generatedAt: string;
  cite_ids: string[];
}
