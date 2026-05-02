"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Alert from "@mui/material/Alert";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, Cell } from "recharts";
import type { PhaseBalance } from "@/lib/m6/types";

const COLORS: Record<"A" | "B" | "C", string> = { A: "#60A5FA", B: "#C9A66B", C: "#4ADE80" };

export function PhasePanel({ phase }: { phase: PhaseBalance }) {
  const data = (["A", "B", "C"] as const).map((p) => ({ phase: p, kw: phase.perPhaseKW[p] }));
  const avg = phase.totalKW / 3;
  const status = phase.imbalancePct >= 10 ? "fail" : phase.imbalancePct >= 6 ? "warn" : "pass";

  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="overline" color="text.secondary">3-phase balance</Typography>
          <Typography variant="body2" color="text.secondary">
            IEEE 1547 target &lt; 6%. Current imbalance{" "}
            <strong style={{ color: status === "fail" ? "#EF6A6A" : status === "warn" ? "#F4B740" : "#4ADE80" }}>
              {phase.imbalancePct}%
            </strong>
          </Typography>
        </Box>
        <Typography variant="h6">{phase.totalKW.toFixed(0)} kW</Typography>
      </Stack>

      <Box sx={{ height: 200 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -12 }}>
            <XAxis dataKey="phase" stroke="#9AA7B5" fontSize={11} />
            <YAxis stroke="#9AA7B5" fontSize={11} unit=" kW" />
            <Tooltip
              contentStyle={{ backgroundColor: "#0F1620", border: "1px solid rgba(255,255,255,0.12)", fontSize: 12 }}
              formatter={(v) => `${Number(v).toFixed(0)} kW`}
            />
            <ReferenceLine y={avg} stroke="rgba(255,255,255,0.4)" strokeDasharray="4 4" />
            <Bar dataKey="kw">
              {data.map((d) => (<Cell key={d.phase} fill={COLORS[d.phase]} />))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Box>

      {phase.rebalanceSuggestion && (
        <Alert severity={status === "fail" ? "error" : "warning"} sx={{ mt: 2, fontSize: 12 }}>
          {phase.rebalanceSuggestion}
        </Alert>
      )}
    </Paper>
  );
}
