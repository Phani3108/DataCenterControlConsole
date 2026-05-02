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
import { runFleetObservability } from "@/lib/m7/engines";
import type { M7Input, M7Output } from "@/lib/m7/types";
import type { DAMACFacility } from "@/lib/shared/types";
import { getPreset } from "@/data/presets";
import { M7InputPanel } from "./InputPanel";
import { FleetHeatmap } from "./FleetHeatmap";
import { UtilChart } from "./UtilChart";
import { RecommendationsPanel } from "./RecommendationsPanel";
import { FleetDebateStream, type SynthesisResult } from "./FleetDebateStream";

const ALL_FACILITIES = (damacFacilitiesJson as unknown as { facilities: DAMACFacility[] }).facilities;

const DEFAULT_INPUT: M7Input = {
  facilityId: "us-tx-1",
  fleetGpu: "B200",
  fleetSize: 768,
  windowHours: 24,
  workloadMix: "training-pretraining",
  stressScenario: "thermal-throttle-row",
};

export function M7SimulatorShell() {
  const searchParams = useSearchParams();
  const presetId = searchParams.get("preset");

  const [input, setInput] = useState<M7Input>(() => {
    if (presetId) {
      const p = getPreset(presetId);
      if (p && p.module === "m7") return p.input as M7Input;
    }
    return DEFAULT_INPUT;
  });

  const [tab, setTab] = useState(0);
  const [synthesis, setSynthesis] = useState<SynthesisResult | null>(null);

  const computed = useMemo<{ ok: true; output: M7Output } | { ok: false; error: string }>(() => {
    try { return { ok: true, output: runFleetObservability(input) }; }
    catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) }; }
  }, [input]);
  const output = computed.ok ? computed.output : null;

  useEffect(() => { setSynthesis(null); }, [input]);

  const preset = presetId ? getPreset(presetId) : undefined;

  if (!output) {
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <Typography variant="h6" sx={{ color: "#EF6A6A" }}>Cannot run fleet observability</Typography>
        <Typography variant="body2" color="text.secondary">{computed.ok ? "" : computed.error}</Typography>
      </Container>
    );
  }

  return (
    <Box sx={{ pb: 8 }}>
      <Box sx={{ borderBottom: "1px solid rgba(255,255,255,0.06)", py: 3 }}>
        <Container maxWidth="xl">
          <Stack direction="row" alignItems="flex-start" spacing={3}>
            <Button component={Link} href="/" variant="text" color="inherit" startIcon={<ArrowBackIcon />} sx={{ color: "text.secondary", mt: 0.5 }}>
              Control Tower
            </Button>
            <Box sx={{ flex: 1 }}>
              <Chip label="M7 · GPU Fleet Observability" color="primary" size="small" sx={{ mb: 1 }} />
              <Typography variant="h4">{preset?.title ?? "OODA-loop GPU control plane"}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {preset?.description ??
                  "Synthesizes a per-GPU snapshot, computes utilization stats + throttle hotspots + NVLink errors, ranks queue/scale/migrate/drain actions. Multi-agent debate commits the top 3."}
              </Typography>
            </Box>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="xl" sx={{ pt: 3 }}>
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Stack spacing={3}>
              <M7InputPanel value={input} onChange={setInput} facilities={ALL_FACILITIES} />
              <Box sx={{ p: 2, border: "1px solid rgba(255,255,255,0.08)", borderRadius: 1 }}>
                <Stack spacing={1}>
                  <Stack direction="row" spacing={2} sx={{ flexWrap: "wrap" }}>
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="caption" color="text.secondary">Aggregate gain available</Typography>
                      <Typography variant="h5" sx={{ color: "#4ADE80" }}>+{output.expectedThroughputGainPct}%</Typography>
                    </Box>
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="caption" color="text.secondary">Lost throughput</Typography>
                      <Typography variant="h5">{output.errors.lostThroughputHours}<span style={{ fontSize: 14, color: "#9AA7B5" }}> GPU-hr</span></Typography>
                    </Box>
                  </Stack>
                </Stack>
              </Box>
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
              <Tab label="Heatmap" />
              <Tab label="Utilization" />
              <Tab label="Actions" />
              <Tab label="Agent debate" />
            </Tabs>
            {tab === 0 && <FleetHeatmap fleet={output.fleet} />}
            {tab === 1 && <UtilChart fleet={output.fleet} util={output.utilization} />}
            {tab === 2 && <RecommendationsPanel recommendations={output.recommendations} expectedThroughputGainPct={output.expectedThroughputGainPct} />}
            {tab === 3 && (
              <FleetDebateStream output={output} presetId={presetId ?? undefined} onSynthesis={setSynthesis} />
            )}
            {tab !== 3 && synthesis && (
              <Box sx={{ mt: 2, p: 2, border: "1px solid rgba(201,166,107,0.3)", borderRadius: 1, bgcolor: "rgba(201,166,107,0.04)" }}>
                <Typography variant="caption" color="text.secondary">
                  Last synthesis · confidence {(synthesis.confidence * 100).toFixed(0)}%
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: "pre-wrap" }}>{synthesis.decision}</Typography>
              </Box>
            )}
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}
