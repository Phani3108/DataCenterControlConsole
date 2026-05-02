"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import type { ZoneTelemetry } from "@/lib/m5/types";

interface Props {
  zones: ZoneTelemetry[];
  proposed?: ZoneTelemetry[];
}

const STATUS_COLORS: Record<ZoneTelemetry["ashraeStatus"], string> = {
  "A1-recommended": "#4ADE80",
  "A1-allowable": "#F4B740",
  "A2-allowable": "#EF6A6A",
  "out-of-band": "#B91C1C",
};

/**
 * Per-zone heatmap — inlet temp, fan, bypass, ASHRAE status.
 * If proposed zones are passed, renders a side-by-side delta strip per row.
 */
export function TelemetryGrid({ zones, proposed }: Props) {
  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Typography variant="overline" color="text.secondary">Per-zone telemetry</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        ASHRAE A1 recommended: 18–27°C inlet. Bypass &amp; recirculation per Schneider WP #150.
      </Typography>

      <Box sx={{ display: "grid", gridTemplateColumns: "1fr", gap: 1.5 }}>
        {zones.map((z, i) => {
          const p = proposed?.[i];
          return (
            <Box
              key={z.zone}
              sx={{
                p: 1.5,
                borderRadius: 1,
                border: "1px solid rgba(255,255,255,0.06)",
                bgcolor: "rgba(255,255,255,0.02)",
                display: "grid",
                gridTemplateColumns: { xs: "1fr 1fr", md: "120px 1fr 1fr 1fr 1fr 1fr 1fr" },
                gap: 1.5,
                alignItems: "center",
              }}
            >
              <Stack direction="row" alignItems="center" spacing={1}>
                <Box
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    bgcolor: STATUS_COLORS[z.ashraeStatus],
                  }}
                />
                <Typography variant="body2" fontWeight={600}>{z.zone}</Typography>
              </Stack>
              <Stat label="Inlet" value={`${z.inletTempC}°C`} delta={p ? p.inletTempC - z.inletTempC : undefined} unit="°C" lowerIsBetter={false} />
              <Stat label="ΔT" value={`${z.deltaTC}°C`} />
              <Stat label="Fan" value={`${z.fanRpmPct}%`} delta={p ? p.fanRpmPct - z.fanRpmPct : undefined} unit="%" lowerIsBetter />
              <Stat label="Bypass" value={`${z.bypassPct}%`} lowerIsBetter />
              <Stat label="Recirc" value={`${z.recirculationPct}%`} lowerIsBetter />
              <Stack direction="column" spacing={0.5}>
                <Typography variant="caption" color="text.secondary">PUE · ASHRAE</Typography>
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Typography variant="body2" fontWeight={600}>{z.zonePUE.toFixed(3)}</Typography>
                  <Chip size="small" label={z.ashraeStatus} sx={{ bgcolor: `${STATUS_COLORS[z.ashraeStatus]}22`, color: STATUS_COLORS[z.ashraeStatus], height: 18, fontSize: 10 }} />
                </Stack>
              </Stack>
            </Box>
          );
        })}
      </Box>
    </Paper>
  );
}

function Stat({ label, value, delta, unit, lowerIsBetter }: { label: string; value: string; delta?: number; unit?: string; lowerIsBetter?: boolean }) {
  const goodDelta = typeof delta === "number" && (lowerIsBetter ? delta < 0 : delta > 0);
  const badDelta = typeof delta === "number" && (lowerIsBetter ? delta > 0 : delta < 0);
  const color = goodDelta ? "#4ADE80" : badDelta ? "#EF6A6A" : "text.secondary";
  return (
    <Stack direction="column" spacing={0.25}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Stack direction="row" alignItems="baseline" spacing={0.5}>
        <Typography variant="body2" fontWeight={600}>{value}</Typography>
        {typeof delta === "number" && Math.abs(delta) > 0.05 && (
          <Typography variant="caption" sx={{ color }}>
            {delta > 0 ? "+" : ""}
            {delta.toFixed(1)}
            {unit ?? ""}
          </Typography>
        )}
      </Stack>
    </Stack>
  );
}
