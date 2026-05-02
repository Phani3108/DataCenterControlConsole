"use client";

import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import type { SetpointProposal } from "@/lib/m5/types";

interface Props {
  proposals: SetpointProposal[];
}

export function SetpointPanel({ proposals }: Props) {
  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Typography variant="overline" color="text.secondary">Engine proposals</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Per-zone setpoint plan from the deterministic optimizer.
        Safety-validator agent can still reject these — see the debate stream.
      </Typography>

      <Stack spacing={1.2}>
        {proposals.map((p) => {
          const tDelta = p.proposed.inletTempC - p.current.inletTempC;
          const fDelta = p.proposed.fanRpmPct - p.current.fanRpmPct;
          return (
            <Box
              key={p.zone}
              sx={{
                p: 1.5,
                borderRadius: 1,
                border: "1px solid",
                borderColor: p.withinAshraeA1 ? "rgba(74,222,128,0.30)" : "rgba(239,106,106,0.40)",
                bgcolor: p.withinAshraeA1 ? "rgba(74,222,128,0.04)" : "rgba(239,106,106,0.04)",
              }}
            >
              <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 0.5 }}>
                <Typography variant="body2" fontWeight={700}>{p.zone}</Typography>
                <Chip
                  size="small"
                  label={p.withinAshraeA1 ? "ASHRAE A1 ✓" : "A1 ✗"}
                  sx={{
                    height: 18,
                    fontSize: 10,
                    bgcolor: p.withinAshraeA1 ? "rgba(74,222,128,0.16)" : "rgba(239,106,106,0.16)",
                    color: p.withinAshraeA1 ? "#4ADE80" : "#EF6A6A",
                  }}
                />
                <Typography variant="caption" color="text.secondary">
                  proj. PUE {p.expectedZonePUE.toFixed(3)}
                </Typography>
              </Stack>
              <Stack direction="row" spacing={3} sx={{ fontSize: 12 }}>
                <Typography variant="caption" color="text.secondary">
                  Inlet {p.current.inletTempC} → <strong>{p.proposed.inletTempC}°C</strong>{" "}
                  <span style={{ color: tDelta >= 0 ? "#4ADE80" : "#EF6A6A" }}>
                    ({tDelta >= 0 ? "+" : ""}
                    {tDelta.toFixed(1)})
                  </span>
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Fan {p.current.fanRpmPct} → <strong>{p.proposed.fanRpmPct}%</strong>{" "}
                  <span style={{ color: fDelta < 0 ? "#4ADE80" : "#EF6A6A" }}>
                    ({fDelta >= 0 ? "+" : ""}
                    {fDelta})
                  </span>
                </Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                {p.rationale}
              </Typography>
            </Box>
          );
        })}
      </Stack>
    </Paper>
  );
}
