"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import type { AnomalyFinding, MitreMapping, Severity } from "@/lib/m8/types";

interface Props {
  findings: AnomalyFinding[];
  mitre: MitreMapping[];
  onSelect?: (id: string) => void;
  selectedId?: string | null;
}

const SEV_COLORS: Record<Severity, string> = {
  critical: "#B91C1C",
  high: "#EF6A6A",
  medium: "#F4B740",
  low: "#9AA7B5",
  info: "#5A6472",
};

export function AlertList({ findings, mitre, onSelect, selectedId }: Props) {
  const mitreByFinding = Object.fromEntries(mitre.map((m) => [m.findingId, m]));
  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Typography variant="overline" color="text.secondary">Findings</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Ranked by severity, confidence, then z-score. Hover for the MITRE tactic.
      </Typography>
      <Stack spacing={1.2}>
        {findings.length === 0 && (
          <Typography variant="body2" color="text.secondary">No findings — baseline is clean.</Typography>
        )}
        {findings.map((f) => {
          const m = mitreByFinding[f.id];
          const selected = selectedId === f.id;
          return (
            <Box
              key={f.id}
              onClick={() => onSelect?.(f.id)}
              sx={{
                p: 1.5,
                borderRadius: 1,
                border: "1px solid",
                borderColor: selected ? SEV_COLORS[f.severity] : "rgba(255,255,255,0.06)",
                bgcolor: "rgba(255,255,255,0.02)",
                cursor: onSelect ? "pointer" : "default",
                transition: "all 0.15s",
                "&:hover": { borderColor: SEV_COLORS[f.severity], bgcolor: "rgba(255,255,255,0.04)" },
              }}
            >
              <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 0.5 }}>
                <Chip
                  size="small"
                  label={f.severity.toUpperCase()}
                  sx={{ height: 18, fontSize: 10, bgcolor: `${SEV_COLORS[f.severity]}22`, color: SEV_COLORS[f.severity] }}
                />
                {m && (
                  <Chip
                    size="small"
                    label={`${m.techniqueId} ${m.techniqueName}`}
                    variant="outlined"
                    sx={{ height: 18, fontSize: 10, borderColor: "rgba(255,255,255,0.16)", color: "text.secondary" }}
                  />
                )}
                <Typography variant="caption" color="text.secondary">conf {(f.confidence * 100).toFixed(0)}%</Typography>
                {f.zScore > 0 && <Typography variant="caption" color="text.secondary">z={f.zScore}</Typography>}
              </Stack>
              <Typography variant="body2" fontWeight={600}>{f.title}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                {f.description}
              </Typography>
            </Box>
          );
        })}
      </Stack>
    </Paper>
  );
}
