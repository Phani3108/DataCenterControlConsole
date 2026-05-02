import type { DAMACFacility } from "@/lib/shared/types";
import type { RackBin } from "../types";

/**
 * Synthetic rack inventory for a DAMAC facility.
 *
 * Real inventory data isn't on a public feed; we derive a plausible layout
 * from the facility's capacityMW + maxRackDensityKW. Deterministic for a
 * given facilityId so demo replays match exactly.
 */
export function synthesizeInventory(facility: DAMACFacility): RackBin[] {
  const totalKW = facility.capacityMW * 1000;
  const perRackKW = facility.maxRackDensityKW;
  const rackCount = Math.max(40, Math.round(totalKW / perRackKW));
  const phases: ("A" | "B" | "C")[] = ["A", "B", "C"];
  const busbarCount = Math.max(2, Math.ceil(rackCount / 24));
  const feederCount = Math.max(2, Math.ceil(rackCount / 32));

  // Baseline existing utilization derived from the facility's operational ratio.
  // Operational facilities have racks already consumed; planned ones are mostly empty.
  // The bin-packer is allocating *new* workload, so we scale prior utilization down
  // to leave realistic greenfield headroom (5–25%).
  const occupancyRatio = facility.capacityMW > 0
    ? Math.min(0.4, facility.operationalMW / facility.capacityMW)
    : 0.10;
  const utilFloor = Math.max(0.02, occupancyRatio * 0.5);
  const utilSpan = 0.20;

  return Array.from({ length: rackCount }, (_, i) => {
    const rowIdx = Math.floor(i / 8);
    const rowChar = String.fromCharCode("A".charCodeAt(0) + (rowIdx % 8));
    const rowZone = `Row-${rowChar}${(Math.floor(rowIdx / 8) + 1).toString()}`;
    const phase = phases[i % 3];
    const busbar = `BB-${(i % busbarCount) + 1}`;
    const feeder = `FDR-${(i % feederCount) + 1}`;

    // Per-rack utilization deterministic, centred on facility occupancy.
    const utilization = utilFloor + ((i * 31) % 31) / 100 * utilSpan;
    const capacityKW = perRackKW;
    const freeKW = round(capacityKW * (1 - utilization), 1);

    // Cooling type — facility-wide for now, but a small fraction of racks at
    // larger campuses are still air-cooled (mixed deployments).
    const cooling: RackBin["cooling"] =
      facility.coolingType === "hybrid" && i % 4 === 0 ? "liquid-dlc" : facility.coolingType;

    return {
      rackId: `R${String(i + 1).padStart(3, "0")}`,
      rowZone,
      capacityKW,
      freeKW,
      phase,
      busbar,
      cooling,
      feeder,
    };
  });
}

function round(x: number, d = 1): number {
  const p = Math.pow(10, d);
  return Math.round(x * p) / p;
}
