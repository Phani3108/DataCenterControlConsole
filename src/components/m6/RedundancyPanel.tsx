"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import type { RedundancyReport, ThermalHeadroomReport } from "@/lib/m6/types";

interface Props {
  redundancy: RedundancyReport;
  thermal: ThermalHeadroomReport;
}

export function RedundancyPanel({ redundancy, thermal }: Props) {
  const feederCapacityKW = redundancy.totalFeederCapacityKW / Math.max(1, redundancy.feedersUsed.length);

  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Stack direction="row" alignItems="baseline" justifyContent="space-between" sx={{ mb: 1 }}>
        <Box>
          <Typography variant="overline" color="text.secondary">N-1 redundancy & thermal envelope</Typography>
          <Typography variant="body2" color="text.secondary">
            IEEE 3006.7 + ASHRAE 90.4 partial PUE
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Chip
            label={redundancy.passesN1 ? "N-1 ✓" : "N-1 ✗"}
            size="small"
            sx={{
              bgcolor: redundancy.passesN1 ? "rgba(74,222,128,0.16)" : "rgba(239,106,106,0.16)",
              color: redundancy.passesN1 ? "#4ADE80" : "#EF6A6A",
            }}
          />
          <Chip
            label={thermal.passesEnvelope ? "Thermal ✓" : "Thermal ✗"}
            size="small"
            sx={{
              bgcolor: thermal.passesEnvelope ? "rgba(74,222,128,0.16)" : "rgba(239,106,106,0.16)",
              color: thermal.passesEnvelope ? "#4ADE80" : "#EF6A6A",
            }}
          />
        </Stack>
      </Stack>

      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
        {redundancy.reliabilitySummary}
      </Typography>

      <Stack spacing={1} sx={{ mb: 2 }}>
        {redundancy.feedersUsed.map((f) => {
          const load = redundancy.feederLoads[f];
          const pct = Math.min(100, (load / Math.max(1, feederCapacityKW)) * 100);
          return (
            <Stack key={f} direction="row" spacing={2} alignItems="center">
              <Typography variant="caption" sx={{ minWidth: 64, fontFamily: "monospace" }}>{f}</Typography>
              <Box sx={{ flex: 1 }}>
                <LinearProgress
                  variant="determinate"
                  value={pct}
                  sx={{
                    height: 8,
                    borderRadius: 0.5,
                    bgcolor: "rgba(255,255,255,0.04)",
                    "& .MuiLinearProgress-bar": { bgcolor: pct > 95 ? "#EF6A6A" : pct > 70 ? "#F4B740" : "#4ADE80" },
                  }}
                />
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ minWidth: 80, textAlign: "right" }}>
                {load.toFixed(0)} / {feederCapacityKW.toFixed(0)} kW
              </Typography>
            </Stack>
          );
        })}
      </Stack>

      <Box sx={{ pt: 2, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <Stack direction="row" spacing={2}>
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" color="text.secondary">Cooling capacity</Typography>
            <Typography variant="body2">{thermal.facilityCoolingCapacityKW.toFixed(0)} kW</Typography>
          </Box>
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" color="text.secondary">Allocated load</Typography>
            <Typography variant="body2">{thermal.totalLoadKW.toFixed(0)} kW</Typography>
          </Box>
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" color="text.secondary">Margin</Typography>
            <Typography variant="body2" sx={{ color: thermal.thermalMarginKW > 0 ? "#4ADE80" : "#EF6A6A" }}>
              {thermal.thermalMarginKW > 0 ? "+" : ""}{thermal.thermalMarginKW.toFixed(0)} kW
            </Typography>
          </Box>
        </Stack>
        {thermal.ashraeRiskZones.length > 0 && (
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
            ASHRAE risk zones (≥60 kW racks): {thermal.ashraeRiskZones.join(", ")}
          </Typography>
        )}
      </Box>
    </Paper>
  );
}
