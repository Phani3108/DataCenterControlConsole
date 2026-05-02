"use client";

import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import Box from "@mui/material/Box";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, Legend } from "recharts";
import type { PUEBreakdown } from "@/lib/m5/types";

interface Props {
  baseline: PUEBreakdown;
  proposed: PUEBreakdown;
}

/**
 * Stacked bar — IT load + mechanical cooling + electrical losses + lighting.
 * Two bars side by side (baseline vs. proposed). Visualizes both the
 * absolute MW shift and the PUE delta.
 */
export function PUEChart({ baseline, proposed }: Props) {
  const data = [
    {
      label: `Baseline · PUE ${baseline.pue.toFixed(3)}`,
      it: baseline.itLoadMW,
      cooling: baseline.mechanicalCoolingMW,
      electrical: baseline.electricalLossesMW,
      lighting: baseline.lightingMiscMW,
      total: baseline.totalFacilityMW,
    },
    {
      label: `Proposed · PUE ${proposed.pue.toFixed(3)}`,
      it: proposed.itLoadMW,
      cooling: proposed.mechanicalCoolingMW,
      electrical: proposed.electricalLossesMW,
      lighting: proposed.lightingMiscMW,
      total: proposed.totalFacilityMW,
    },
  ];

  const pueDelta = baseline.pue - proposed.pue;

  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Stack direction="row" alignItems="baseline" justifyContent="space-between" sx={{ mb: 1 }}>
        <Box>
          <Typography variant="overline" color="text.secondary">PUE breakdown</Typography>
          <Typography variant="body2" color="text.secondary">
            Mechanical · electrical · lighting (ASHRAE 90.4 partial PUE)
          </Typography>
        </Box>
        <Typography variant="body2" sx={{ color: pueDelta > 0 ? "#4ADE80" : "text.secondary" }}>
          ΔPUE {pueDelta > 0 ? "−" : "+"}
          {Math.abs(pueDelta).toFixed(3)}
        </Typography>
      </Stack>

      <Box sx={{ height: 280, mt: 2 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -12 }}>
            <XAxis dataKey="label" stroke="#9AA7B5" fontSize={11} />
            <YAxis stroke="#9AA7B5" fontSize={11} unit=" MW" />
            <Tooltip
              contentStyle={{ backgroundColor: "#0F1620", border: "1px solid rgba(255,255,255,0.12)", fontSize: 12 }}
              formatter={(v) => `${Number(v).toFixed(3)} MW`}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="it" stackId="a" name="IT load" fill="#4F7CAC">
              {data.map((_, i) => <Cell key={i} />)}
            </Bar>
            <Bar dataKey="cooling" stackId="a" name="Mechanical cooling" fill="#C9A66B" />
            <Bar dataKey="electrical" stackId="a" name="Electrical losses" fill="#F4B740" />
            <Bar dataKey="lighting" stackId="a" name="Lighting + misc" fill="#5A6472" />
          </BarChart>
        </ResponsiveContainer>
      </Box>
    </Paper>
  );
}
