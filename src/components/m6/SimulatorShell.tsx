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
import { runAllocation } from "@/lib/m6/engines";
import type { M6Input, M6Output } from "@/lib/m6/types";
import type { DAMACFacility } from "@/lib/shared/types";
import { getPreset } from "@/data/presets";
import { M6InputPanel } from "./InputPanel";
import { AllocationGrid } from "./AllocationGrid";
import { PhasePanel } from "./PhasePanel";
import { RedundancyPanel } from "./RedundancyPanel";
import { CapacityDebateStream, type SynthesisResult } from "./CapacityDebateStream";

const ALL_FACILITIES = (damacFacilitiesJson as unknown as { facilities: DAMACFacility[] }).facilities;

const DEFAULT_INPUT: M6Input = {
  facilityId: "us-va-1",
  workload: {
    name: "FrontierLab GB200 Pod",
    gpu: "GB200-NVL72",
    systems: 28,
    requiresDLC: true,
    n1Critical: true,
  },
  strategy: "balanced",
};

export function M6SimulatorShell() {
  const searchParams = useSearchParams();
  const presetId = searchParams.get("preset");

  const [input, setInput] = useState<M6Input>(() => {
    if (presetId) {
      const p = getPreset(presetId);
      if (p && p.module === "m6") return p.input as M6Input;
    }
    return DEFAULT_INPUT;
  });

  const [tab, setTab] = useState(0);
  const [synthesis, setSynthesis] = useState<SynthesisResult | null>(null);

  const computed = useMemo<{ ok: true; output: M6Output } | { ok: false; error: string }>(() => {
    try { return { ok: true, output: runAllocation(input) }; }
    catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) }; }
  }, [input]);
  const output = computed.ok ? computed.output : null;
  const runtimeError = computed.ok ? null : computed.error;

  useEffect(() => { setSynthesis(null); }, [input]);

  const preset = presetId ? getPreset(presetId) : undefined;

  if (runtimeError || !output) {
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <Typography variant="h6" sx={{ color: "#EF6A6A" }}>Cannot run allocation</Typography>
        <Typography variant="body2" color="text.secondary">{runtimeError ?? "unknown error"}</Typography>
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
              <Chip label="M6 · Power & Rack Capacity Allocator" color="primary" size="small" sx={{ mb: 1 }} />
              <Typography variant="h4">{preset?.title ?? "Workload-aware capacity allocator"}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {preset?.description ??
                  "Bin-packs the workload across the rack inventory; checks 3-phase imbalance (IEEE 1547), N-1 feeder redundancy (IEEE 3006.7), and ASHRAE 90.4 thermal envelope. Multi-agent debate decides ship / rebalance / reject."}
              </Typography>
            </Box>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="xl" sx={{ pt: 3 }}>
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Stack spacing={3}>
              <M6InputPanel value={input} onChange={setInput} facilities={ALL_FACILITIES} />
              <Box sx={{ p: 2, border: "1px solid rgba(255,255,255,0.08)", borderRadius: 1 }}>
                <Stack direction="row" spacing={2}>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" color="text.secondary">Requested</Typography>
                    <Typography variant="h6">{output.totalRequestedMW} MW</Typography>
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" color="text.secondary">Allocated</Typography>
                    <Typography variant="h6" sx={{ color: output.shortfallMW > 0 ? "#F4B740" : "#4ADE80" }}>
                      {output.totalAllocatedMW} MW
                    </Typography>
                  </Box>
                  {output.shortfallMW > 0 && (
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="caption" color="text.secondary">Shortfall</Typography>
                      <Typography variant="h6" sx={{ color: "#EF6A6A" }}>{output.shortfallMW} MW</Typography>
                    </Box>
                  )}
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
              <Tab label="Floor plan" />
              <Tab label="3-phase + grid" />
              <Tab label="Redundancy + thermal" />
              <Tab label="Agent debate" />
            </Tabs>
            {tab === 0 && <AllocationGrid inventory={output.rackInventory} allocations={output.allocations} />}
            {tab === 1 && <PhasePanel phase={output.phaseBalance} />}
            {tab === 2 && <RedundancyPanel redundancy={output.redundancy} thermal={output.thermal} />}
            {tab === 3 && (
              <CapacityDebateStream output={output} presetId={presetId ?? undefined} onSynthesis={setSynthesis} />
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
