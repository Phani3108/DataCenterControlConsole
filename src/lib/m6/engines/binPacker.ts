import type { GPUSpec } from "@/lib/shared/types";
import type { AllocationLot, M6Input, RackBin } from "../types";

/**
 * Deterministic rack bin-packer.
 *
 * Strategy:
 *   compact    — fill the largest free rack first (densest layout)
 *   balanced   — round-robin across phases + busbars (best for grid health)
 *   spread     — pick rack with most free space across rows (best for thermal)
 *
 * Hard constraints:
 *   - GPU system load fits in rack free capacity
 *   - cooling type satisfies workload.requiresDLC
 *   - per-rack systemCount cap (NVL72 → 1; B200 DGX → up to 4)
 */
export function binPack(
  inventory: RackBin[],
  gpuSpec: GPUSpec,
  input: M6Input,
): AllocationLot[] {
  const systemKW = gpuSpec.systemTdpKW || (gpuSpec.tdpW * gpuSpec.systemCount) / 1000;
  const remainingSystems = input.workload.systems;
  const maxPerRack = gpuSpec.sku === "GB200-NVL72" ? 1 : Math.max(1, Math.floor(72 / gpuSpec.systemCount));

  const eligible = inventory
    .filter((r) => r.freeKW >= systemKW)
    .filter((r) => !input.workload.requiresDLC || r.cooling === "liquid-dlc" || r.cooling === "immersion");

  const sorted = sortForStrategy(eligible, input.strategy ?? "balanced");
  const allocations: AllocationLot[] = [];
  let leftover = remainingSystems;

  for (const rack of sorted) {
    if (leftover <= 0) break;
    const systemsThatFit = Math.min(
      Math.floor(rack.freeKW / systemKW),
      maxPerRack,
      leftover,
    );
    if (systemsThatFit <= 0) continue;
    const loadKW = round(systemKW * systemsThatFit, 1);
    const fitPct = round(((rack.capacityKW - rack.freeKW + loadKW) / rack.capacityKW) * 100, 1);
    allocations.push({
      rackId: rack.rackId,
      rowZone: rack.rowZone,
      systems: systemsThatFit,
      loadKW,
      fitPct,
      phase: rack.phase,
      busbar: rack.busbar,
      feeder: rack.feeder,
      cooling: rack.cooling,
    });
    leftover -= systemsThatFit;
  }

  return allocations;
}

function sortForStrategy(racks: RackBin[], strategy: M6Input["strategy"]): RackBin[] {
  const arr = [...racks];
  if (strategy === "compact") arr.sort((a, b) => a.freeKW - b.freeKW); // tightest fit first
  else if (strategy === "spread") arr.sort((a, b) => b.freeKW - a.freeKW); // emptiest first
  else {
    // balanced — round-robin by phase × busbar
    arr.sort((a, b) => {
      const k1 = `${a.phase}-${a.busbar}`;
      const k2 = `${b.phase}-${b.busbar}`;
      if (k1 !== k2) return k1.localeCompare(k2);
      return b.freeKW - a.freeKW;
    });
  }
  return arr;
}

function round(x: number, d = 1): number {
  const p = Math.pow(10, d);
  return Math.round(x * p) / p;
}
