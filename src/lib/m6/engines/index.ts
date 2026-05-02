import damacFacilitiesJson from "@/data/damac-facilities.json";
import gpuSpecsJson from "@/data/gpu-specs.json";
import type { DAMACFacility, GPUSpec } from "@/lib/shared/types";
import type { M6Input, M6Output } from "../types";
import { synthesizeInventory } from "../synth/inventory";
import { binPack } from "./binPacker";
import { phaseBalance } from "./phaseBalance";
import { n1Redundancy } from "./n1Redundancy";
import { thermalHeadroom } from "./thermalHeadroom";

function loadFacilities(): DAMACFacility[] {
  return (damacFacilitiesJson as unknown as { facilities: DAMACFacility[] }).facilities;
}
function loadGPUs(): GPUSpec[] {
  return (gpuSpecsJson as unknown as { gpus: GPUSpec[] }).gpus;
}

/** Pure — runs the full allocation pipeline for the workload. */
export function runAllocation(input: M6Input): M6Output {
  const facility = loadFacilities().find((f) => f.id === input.facilityId);
  if (!facility) throw new Error(`Unknown facility "${input.facilityId}".`);
  const gpu = loadGPUs().find((g) => g.sku === input.workload.gpu);
  if (!gpu) throw new Error(`Unknown GPU "${input.workload.gpu}".`);

  const inventory = synthesizeInventory(facility);
  const rackDensityByRack: Record<string, number> = Object.fromEntries(
    inventory.map((r) => [r.rackId, r.capacityKW]),
  );

  const allocations = binPack(inventory, gpu, input);
  const totalAllocatedKW = allocations.reduce((acc, a) => acc + a.loadKW, 0);
  const systemKW = gpu.systemTdpKW || (gpu.tdpW * gpu.systemCount) / 1000;
  const totalRequestedKW = systemKW * input.workload.systems;

  const phase = phaseBalance(allocations);
  const redundancy = n1Redundancy(allocations);
  const thermal = thermalHeadroom(facility, allocations, rackDensityByRack);

  const blocking: string[] = [];
  if (totalAllocatedKW < totalRequestedKW * 0.999) blocking.push("rack-shortfall");
  if (!redundancy.passesN1) blocking.push("n1-fail");
  if (!thermal.passesEnvelope) blocking.push("thermal-undersized");
  if (phase.imbalancePct >= 10) blocking.push("phase-imbalance");
  if (input.workload.requiresDLC && allocations.some((a) => !["liquid-dlc", "immersion"].includes(a.cooling))) {
    blocking.push("cooling-mismatch");
  }

  return {
    input,
    facility,
    totalRequestedMW: round(totalRequestedKW / 1000, 3),
    totalAllocatedMW: round(totalAllocatedKW / 1000, 3),
    shortfallMW: round(Math.max(0, totalRequestedKW - totalAllocatedKW) / 1000, 3),
    rackInventory: inventory,
    allocations,
    phaseBalance: phase,
    redundancy,
    thermal,
    blockingFlags: blocking,
    generatedAt: new Date().toISOString(),
    cite_ids: [
      "ocp-rack-power-2024",
      "ieee-1547-2018",
      "ieee-3006-7-2017",
      "ms-azure-power-2024",
      "ashrae-90-4-2022",
      "uptime-tier-standard",
    ],
  };
}

export { binPack, phaseBalance, n1Redundancy, thermalHeadroom };

function round(x: number, d = 0): number {
  const p = Math.pow(10, d);
  return Math.round(x * p) / p;
}
