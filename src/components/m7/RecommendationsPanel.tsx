"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import type { Recommendation } from "@/lib/m7/types";

interface Props {
  recommendations: Recommendation[];
  expectedThroughputGainPct: number;
}

const KIND_COLORS: Record<Recommendation["kind"], string> = {
  drain: "#B91C1C",
  migrate: "#EF6A6A",
  queue: "#60A5FA",
  "scale-up": "#F4B740",
  "rebalance-mig": "#4ADE80",
};

const KIND_LABELS: Record<Recommendation["kind"], string> = {
  drain: "Drain",
  migrate: "Migrate",
  queue: "Queue",
  "scale-up": "Scale up",
  "rebalance-mig": "Rebalance MIG",
};

const PRIO_LABELS: Record<Recommendation["priority"], { label: string; color: string }> = {
  high: { label: "high", color: "#EF6A6A" },
  med: { label: "med", color: "#F4B740" },
  low: { label: "low", color: "#9AA7B5" },
};

export function RecommendationsPanel({ recommendations, expectedThroughputGainPct }: Props) {
  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="overline" color="text.secondary">Recommended actions</Typography>
          <Typography variant="body2" color="text.secondary">
            OODA-loop output · expected aggregate gain{" "}
            <strong style={{ color: "#4ADE80" }}>+{expectedThroughputGainPct}%</strong>
          </Typography>
        </Box>
      </Stack>

      <Stack spacing={1.2}>
        {recommendations.length === 0 && (
          <Typography variant="body2" color="text.secondary">No actions required — fleet is healthy.</Typography>
        )}
        {recommendations.map((r, i) => {
          const target =
            "rack" in r && r.rack ? `rack ${r.rack}${("addNodes" in r) ? ` (+${r.addNodes} nodes)` : ""}` :
            "gpuIds" in r ? `${r.gpuIds.length} GPUs` : "";
          return (
            <Box
              key={i}
              sx={{
                p: 1.5,
                borderRadius: 1,
                border: "1px solid rgba(255,255,255,0.06)",
                bgcolor: "rgba(255,255,255,0.02)",
                borderLeft: `3px solid ${KIND_COLORS[r.kind]}`,
              }}
            >
              <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 0.5 }}>
                <Chip
                  size="small"
                  label={KIND_LABELS[r.kind]}
                  sx={{ height: 20, fontSize: 11, bgcolor: `${KIND_COLORS[r.kind]}22`, color: KIND_COLORS[r.kind] }}
                />
                <Chip
                  size="small"
                  label={PRIO_LABELS[r.priority].label}
                  sx={{ height: 18, fontSize: 10, bgcolor: `${PRIO_LABELS[r.priority].color}22`, color: PRIO_LABELS[r.priority].color }}
                />
                <Typography variant="caption" color="text.secondary">{target}</Typography>
                <Typography variant="caption" sx={{ ml: "auto", color: "#4ADE80" }}>+{r.expectedGainPct}%</Typography>
              </Stack>
              <Typography variant="body2" color="text.primary">{r.reason}</Typography>
              {"targetRack" in r && (
                <Typography variant="caption" color="text.secondary">→ target rack {r.targetRack}</Typography>
              )}
            </Box>
          );
        })}
      </Stack>
    </Paper>
  );
}
