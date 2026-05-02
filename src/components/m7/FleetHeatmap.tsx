"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Tooltip from "@mui/material/Tooltip";
import type { GPUTelemetry } from "@/lib/m7/types";

interface Props {
  fleet: GPUTelemetry[];
}

const STATUS_COLORS: Record<GPUTelemetry["status"], string> = {
  healthy: "#4ADE80",
  underutilized: "#60A5FA",
  throttled: "#F4B740",
  degraded: "#EF6A6A",
  failing: "#B91C1C",
};

/**
 * Heatmap colored by status. Hover for per-GPU detail. Cap render at 1024
 * tiles for browsers without GPU acceleration; show a "+N more" footer if
 * the fleet exceeds the cap.
 */
const TILE_CAP = 1024;

export function FleetHeatmap({ fleet }: Props) {
  const visible = fleet.slice(0, TILE_CAP);
  const truncated = fleet.length - visible.length;

  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="overline" color="text.secondary">Fleet heatmap</Typography>
          <Typography variant="body2" color="text.secondary">
            {fleet.length} GPUs · color = status · hover for detail
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 0.5 }}>
          {(Object.entries(STATUS_COLORS) as [keyof typeof STATUS_COLORS, string][]).map(([k, v]) => {
            const count = fleet.filter((g) => g.status === k).length;
            return (
              <Stack key={k} direction="row" spacing={0.5} alignItems="center">
                <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: v }} />
                <Typography variant="caption" color="text.secondary">{k} {count}</Typography>
              </Stack>
            );
          })}
        </Stack>
      </Stack>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(18px, 1fr))",
          gap: 0.4,
        }}
      >
        {visible.map((g) => (
          <Tooltip
            key={g.gpuId}
            title={(
              <pre style={{ margin: 0, fontSize: 10 }}>
{`${g.gpuId}
${g.rack} · ${g.node}
SM ${g.smUtilPct}% · Mem ${g.memUtilPct}% · Power ${g.powerPct}%
Temp ${g.gpuTempC}°C · throttle ${g.throttleEvents}
NVLink err ${g.nvlinkErrors} · ECC corr ${g.eccCorrected} / unc ${g.eccUncorrected}
status ${g.status}`}
              </pre>
            )}
          >
            <Box
              sx={{
                aspectRatio: "1",
                borderRadius: 0.4,
                bgcolor: STATUS_COLORS[g.status],
                opacity: g.status === "healthy" ? 0.6 : 1,
                transition: "all 0.15s",
                "&:hover": { transform: "scale(1.4)", zIndex: 1 },
              }}
            />
          </Tooltip>
        ))}
      </Box>
      {truncated > 0 && (
        <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: "block" }}>
          + {truncated} more GPUs not rendered (showing first {TILE_CAP})
        </Typography>
      )}
    </Paper>
  );
}
