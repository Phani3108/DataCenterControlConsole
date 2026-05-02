"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Button from "@mui/material/Button";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import damacFacilitiesJson from "@/data/damac-facilities.json";
import { runCoolingAnalysis } from "@/lib/m5/engines";
import type { M5Input, M5Output, ZoneTelemetry } from "@/lib/m5/types";
import type { DAMACFacility } from "@/lib/shared/types";
import { getPreset } from "@/data/presets";
import { M5InputPanel } from "./InputPanel";
import { TelemetryGrid } from "./TelemetryGrid";
import { PUEChart } from "./PUEChart";
import { SetpointPanel } from "./SetpointPanel";
import { SavingsCallout } from "./SavingsCallout";
import { CoolingDebateStream, type SynthesisResult } from "./CoolingDebateStream";

const ALL_FACILITIES = (damacFacilitiesJson as unknown as { facilities: DAMACFacility[] }).facilities;

const DEFAULT_INPUT: M5Input = {
  facilityId: "jakarta-2",
  hourOfDay: 14,
  ambientTempC: 33,
  itLoadMW: 18,
  aiTrainingShare: 0.7,
  aggressiveness: 0.55,
};

export function M5SimulatorShell() {
  const searchParams = useSearchParams();
  const presetId = searchParams.get("preset");

  const [input, setInput] = useState<M5Input>(() => {
    if (presetId) {
      const p = getPreset(presetId);
      if (p && p.module === "m5") return p.input as M5Input;
    }
    return DEFAULT_INPUT;
  });

  const [tab, setTab] = useState(0);
  const [synthesis, setSynthesis] = useState<SynthesisResult | null>(null);

  const computed = useMemo<{ ok: true; output: M5Output } | { ok: false; error: string }>(() => {
    try { return { ok: true, output: runCoolingAnalysis(input) }; }
    catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) }; }
  }, [input]);
  const output = computed.ok ? computed.output : null;
  const preset = presetId ? getPreset(presetId) : undefined;

  const proposedZones: ZoneTelemetry[] = useMemo(() => {
    if (!output) return [];
    return output.zones.map((z) => {
      const p = output.proposals.find((pp) => pp.zone === z.zone);
      if (!p) return z;
      return { ...z, inletTempC: p.proposed.inletTempC, fanRpmPct: p.proposed.fanRpmPct, zonePUE: p.expectedZonePUE };
    });
  }, [output]);

  useEffect(() => { setSynthesis(null); }, [input]);

  if (!output) {
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <Typography variant="h6" sx={{ color: "#EF6A6A" }}>Cannot run cooling analysis</Typography>
        <Typography variant="body2" color="text.secondary">{computed.ok ? "" : computed.error}</Typography>
      </Container>
    );
  }

  return (
    <Box sx={{ pb: 8 }}>
      <Box sx={{ borderBottom: "1px solid rgba(255,255,255,0.06)", py: 3 }}>
        <Container maxWidth="xl">
          <Stack direction="row" alignItems="flex-start" spacing={3}>
            <Button
              component={Link}
              href="/"
              variant="text"
              color="inherit"
              startIcon={<ArrowBackIcon />}
              sx={{ color: "text.secondary", mt: 0.5 }}
            >
              Control Tower
            </Button>
            <Box sx={{ flex: 1 }}>
              <Chip label="M5 · Cooling & PUE Co-pilot" color="primary" size="small" sx={{ mb: 1 }} />
              <Typography variant="h4">{preset?.title ?? "Closed-loop cooling optimizer"}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {preset?.description ??
                  "Per-zone telemetry + ASHRAE A1 envelope check + setpoint optimizer. Multi-agent debate proposes the next setpoint plan; Opus narrator commits the recommendation."}
              </Typography>
            </Box>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="xl" sx={{ pt: 3 }}>
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Stack spacing={3}>
              <M5InputPanel value={input} onChange={setInput} facilities={ALL_FACILITIES} />
              <SavingsCallout savings={output.savings} />
              {output.blockingFlags.length > 0 && (
                <Box sx={{ p: 2, borderRadius: 1, border: "1px solid rgba(239,106,106,0.4)", bgcolor: "rgba(239,106,106,0.04)" }}>
                  <Typography variant="overline" sx={{ color: "#EF6A6A" }}>Blocking flags</Typography>
                  <Stack spacing={0.5} sx={{ mt: 0.5 }}>
                    {output.blockingFlags.map((f) => (
                      <Typography key={f} variant="caption" color="text.secondary">· {f}</Typography>
                    ))}
                  </Stack>
                </Box>
              )}
            </Stack>
          </Grid>

          <Grid size={{ xs: 12, md: 8 }}>
            <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
              <Tab label="Telemetry" />
              <Tab label="PUE breakdown" />
              <Tab label="Proposals" />
              <Tab label="Agent debate" />
            </Tabs>
            {tab === 0 && <TelemetryGrid zones={output.zones} proposed={proposedZones} />}
            {tab === 1 && <PUEChart baseline={output.baselinePUE} proposed={output.proposedPUE} />}
            {tab === 2 && <SetpointPanel proposals={output.proposals} />}
            {tab === 3 && (
              <CoolingDebateStream
                output={output}
                presetId={presetId ?? undefined}
                onSynthesis={setSynthesis}
              />
            )}
            {tab !== 3 && synthesis && (
              <Box sx={{ mt: 2, p: 2, border: "1px solid rgba(201,166,107,0.3)", borderRadius: 1, bgcolor: "rgba(201,166,107,0.04)" }}>
                <Typography variant="caption" color="text.secondary">
                  Last synthesis · confidence {(synthesis.confidence * 100).toFixed(0)}%
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: "pre-wrap" }}>
                  {synthesis.decision}
                </Typography>
              </Box>
            )}
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}
