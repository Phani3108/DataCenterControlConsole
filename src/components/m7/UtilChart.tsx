"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, Cell } from "recharts";
import type { GPUTelemetry, UtilizationStats } from "@/lib/m7/types";

interface Props {
  fleet: GPUTelemetry[];
  util: UtilizationStats;
}

const BUCKET_LABELS = ["0–10", "10–20", "20–30", "30–40", "40–50", "50–60", "60–70", "70–80", "80–90", "90–100"];

export function UtilChart({ fleet, util }: Props) {
  const buckets = new Array(10).fill(0);
  for (const g of fleet) {
    const idx = Math.min(9, Math.floor(g.smUtilPct / 10));
    buckets[idx] += 1;
  }
  const data = BUCKET_LABELS.map((label, i) => ({ label, count: buckets[i] }));
  const targetIdx = 7; // 70-80% target band

  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="overline" color="text.secondary">SM utilization distribution</Typography>
          <Typography variant="body2" color="text.secondary">
            mean {util.meanSmUtil}% · median {util.medianSmUtil}% · σ {util.smStdDev} · p10/p90 {util.p10SmUtil}/{util.p90SmUtil}%
          </Typography>
        </Box>
      </Stack>

      <Box sx={{ height: 220 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -12 }}>
            <XAxis dataKey="label" stroke="#9AA7B5" fontSize={10} />
            <YAxis stroke="#9AA7B5" fontSize={11} />
            <Tooltip
              contentStyle={{ backgroundColor: "#0F1620", border: "1px solid rgba(255,255,255,0.12)", fontSize: 12 }}
              formatter={(v) => `${Number(v)} GPUs`}
            />
            <ReferenceLine x={BUCKET_LABELS[targetIdx]} stroke="rgba(74,222,128,0.5)" strokeDasharray="4 4" />
            <Bar dataKey="count">
              {data.map((d, i) => {
                const color = i < 3 ? "#60A5FA" : i < 7 ? "#C9A66B" : "#4ADE80";
                return <Cell key={d.label} fill={color} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Box>

      <Stack direction="row" spacing={3} sx={{ mt: 2, pt: 2, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <Box>
          <Typography variant="caption" color="text.secondary">Underutilized</Typography>
          <Typography variant="body2" sx={{ color: "#60A5FA" }}>{util.underutilizedGpus}</Typography>
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary">Hot (&gt;84°C)</Typography>
          <Typography variant="body2" sx={{ color: "#F4B740" }}>{util.hotGpus}</Typography>
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary">Throttled</Typography>
          <Typography variant="body2" sx={{ color: "#EF6A6A" }}>{util.throttledGpus}</Typography>
        </Box>
      </Stack>
    </Paper>
  );
}
