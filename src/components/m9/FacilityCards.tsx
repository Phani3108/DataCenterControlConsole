"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import type { FacilityFit } from "@/lib/m9/types";

interface Props {
  fits: FacilityFit[];
  recommendedIds: string[];
}

export function FacilityCards({ fits, recommendedIds }: Props) {
  const recSet = new Set(recommendedIds);
  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Typography variant="overline" color="text.secondary">Facility shortlist</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Ranked by fit score. Recommended facilities meet every constraint.
      </Typography>

      <Stack spacing={1.2}>
        {fits.map((f) => {
          const isRec = recSet.has(f.facility.id);
          return (
            <Box
              key={f.facility.id}
              sx={{
                p: 1.5,
                borderRadius: 1,
                border: "1px solid",
                borderColor: isRec ? "rgba(74,222,128,0.4)" : "rgba(255,255,255,0.06)",
                bgcolor: isRec ? "rgba(74,222,128,0.04)" : "rgba(255,255,255,0.02)",
              }}
            >
              <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 0.5 }}>
                <Typography variant="body2" fontWeight={700}>{f.facility.name}</Typography>
                <Typography variant="caption" color="text.secondary">{f.facility.city}, {f.facility.country}</Typography>
                <Chip
                  size="small"
                  label={isRec ? "RECOMMENDED" : f.meetsConstraints ? "FITS" : "BLOCKED"}
                  sx={{
                    height: 18, fontSize: 10,
                    bgcolor: isRec ? "rgba(74,222,128,0.16)" : f.meetsConstraints ? "rgba(96,165,250,0.16)" : "rgba(239,106,106,0.16)",
                    color: isRec ? "#4ADE80" : f.meetsConstraints ? "#60A5FA" : "#EF6A6A",
                  }}
                />
                <Box sx={{ ml: "auto" }}>
                  <Typography variant="caption" color="text.secondary">fit </Typography>
                  <Typography variant="body2" component="span" fontWeight={700}>{f.fitScore}</Typography>
                </Box>
              </Stack>

              <Box sx={{ mt: 0.5 }}>
                <LinearProgress
                  variant="determinate"
                  value={f.fitScore}
                  sx={{
                    height: 6, borderRadius: 0.5, bgcolor: "rgba(255,255,255,0.04)",
                    "& .MuiLinearProgress-bar": { bgcolor: f.fitScore >= 70 ? "#4ADE80" : f.fitScore >= 40 ? "#F4B740" : "#EF6A6A" },
                  }}
                />
              </Box>

              <Stack direction="row" spacing={3} sx={{ mt: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  Available: <strong>{f.availableMW} MW</strong>
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Ready: <strong>{f.monthsToReady} mo</strong>
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Status: <strong>{f.facility.status}</strong>
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Cooling: <strong>{f.facility.coolingType}</strong>
                </Typography>
              </Stack>

              {f.blockingReasons.length > 0 && (
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                  Blocking: {f.blockingReasons.join(" · ")}
                </Typography>
              )}
            </Box>
          );
        })}
      </Stack>
    </Paper>
  );
}
