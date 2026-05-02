"use client";

import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import type { SavingsForecast } from "@/lib/m5/types";

interface Props {
  savings: SavingsForecast;
}

export function SavingsCallout({ savings }: Props) {
  const tiles = [
    { label: "Daily kWh saved", value: savings.savedkWhPerDay.toLocaleString(), suffix: "kWh/day", accent: "#C9A66B" },
    { label: "Reduction", value: `${savings.savedPct}%`, suffix: "of facility load", accent: "#4ADE80" },
    { label: "Annual savings", value: `$${(savings.annualUSDSaved / 1_000_000).toFixed(2)}M`, suffix: `@ $${savings.pricePerMWhUSD}/MWh`, accent: "#F4B740" },
    { label: "CO₂e avoided", value: `${savings.tCO2eAvoidedPerYear} t`, suffix: "/year", accent: "#4F7CAC" },
  ];

  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Typography variant="overline" color="text.secondary">Projected savings</Typography>
      <Stack
        direction="row"
        spacing={2}
        sx={{
          mt: 1.5,
          flexWrap: { xs: "wrap", md: "nowrap" },
          gap: 2,
        }}
      >
        {tiles.map((t) => (
          <Box
            key={t.label}
            sx={{
              flex: 1,
              minWidth: 140,
              p: 2,
              borderRadius: 1,
              borderLeft: `3px solid ${t.accent}`,
              bgcolor: "rgba(255,255,255,0.02)",
            }}
          >
            <Typography variant="caption" color="text.secondary">{t.label}</Typography>
            <Typography variant="h5" sx={{ mt: 0.5, color: t.accent, fontWeight: 700 }}>
              {t.value}
            </Typography>
            <Typography variant="caption" color="text.secondary">{t.suffix}</Typography>
          </Box>
        ))}
      </Stack>
    </Paper>
  );
}
