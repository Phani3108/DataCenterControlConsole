"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Tooltip from "@mui/material/Tooltip";
import type { AllocationLot, RackBin } from "@/lib/m6/types";

interface Props {
  inventory: RackBin[];
  allocations: AllocationLot[];
}

const PHASE_COLORS: Record<string, string> = { A: "#60A5FA", B: "#C9A66B", C: "#4ADE80" };

/**
 * Floor-plan style grid: every rack is a tile colored by phase, sized by
 * remaining headroom. Allocated racks show a fill ring proportional to the
 * placed load.
 */
export function AllocationGrid({ inventory, allocations }: Props) {
  const allocByRack = Object.fromEntries(allocations.map((a) => [a.rackId, a]));
  const allocSet = new Set(allocations.map((a) => a.rackId));

  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="overline" color="text.secondary">Rack floor plan</Typography>
          <Typography variant="body2" color="text.secondary">
            {inventory.length} racks · {allocations.length} placed · phases A·B·C
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          {(["A", "B", "C"] as const).map((p) => (
            <Stack key={p} direction="row" spacing={0.5} alignItems="center">
              <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: PHASE_COLORS[p] }} />
              <Typography variant="caption" color="text.secondary">{p}</Typography>
            </Stack>
          ))}
        </Stack>
      </Stack>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(28px, 1fr))",
          gap: 0.5,
        }}
      >
        {inventory.map((r) => {
          const placed = allocSet.has(r.rackId);
          const a = allocByRack[r.rackId];
          const fillPct = a ? a.fitPct : ((r.capacityKW - r.freeKW) / r.capacityKW) * 100;
          const tooltipBody = placed
            ? `${r.rackId} · ${r.rowZone} · ${r.cooling}\n${a.systems} systems @ ${a.loadKW} kW\nphase ${r.phase} · ${r.busbar} · ${r.feeder}\nfit ${a.fitPct}%`
            : `${r.rackId} · ${r.rowZone} · ${r.cooling}\nfree ${r.freeKW.toFixed(0)} of ${r.capacityKW} kW\nphase ${r.phase} · ${r.busbar} · ${r.feeder}`;
          return (
            <Tooltip key={r.rackId} title={<pre style={{ margin: 0, fontSize: 10 }}>{tooltipBody}</pre>}>
              <Box
                sx={{
                  position: "relative",
                  aspectRatio: "1",
                  borderRadius: 0.5,
                  border: `1px solid ${placed ? PHASE_COLORS[r.phase] : "rgba(255,255,255,0.08)"}`,
                  bgcolor: placed ? `${PHASE_COLORS[r.phase]}33` : "rgba(255,255,255,0.02)",
                  overflow: "hidden",
                  transition: "all 0.2s",
                  "&:hover": { transform: "scale(1.15)", zIndex: 1 },
                }}
              >
                <Box
                  sx={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: `${Math.min(100, fillPct)}%`,
                    bgcolor: placed ? PHASE_COLORS[r.phase] : "rgba(255,255,255,0.08)",
                    opacity: 0.7,
                  }}
                />
              </Box>
            </Tooltip>
          );
        })}
      </Box>
    </Paper>
  );
}
