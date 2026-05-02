import type { GPUTelemetry, ThrottleReport } from "../types";

export function throttleAnalyzer(fleet: GPUTelemetry[]): ThrottleReport {
  const totalEvents = fleet.reduce((acc, g) => acc + g.throttleEvents, 0);
  const affected = fleet.filter((g) => g.throttleEvents > 0);
  const perRack: Record<string, number> = {};
  for (const g of fleet) perRack[g.rack] = (perRack[g.rack] ?? 0) + g.throttleEvents;

  // Hotspot racks contribute >25% of throttle events.
  const hotspotRacks: string[] = [];
  for (const [rack, events] of Object.entries(perRack)) {
    if (totalEvents > 0 && events / totalEvents > 0.25) hotspotRacks.push(rack);
  }

  let worstNodeId: string | null = null;
  let worstEvents = 0;
  for (const g of fleet) {
    const nodeId = `${g.rack}::${g.node}`;
    if (g.throttleEvents > worstEvents) {
      worstEvents = g.throttleEvents;
      worstNodeId = nodeId;
    }
  }

  return {
    totalEvents,
    affectedGpus: affected.length,
    hotspotRacks,
    worstNodeId,
    factors: {
      worstNodeEvents: worstEvents,
      uniqueRacksWithThrottle: Object.values(perRack).filter((v) => v > 0).length,
    },
    cite_ids: ["nvidia-dcgm-docs", "ashrae-tc99-thermal-2021"],
  };
}
