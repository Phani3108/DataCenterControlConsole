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
import { runSocAnalysis } from "@/lib/m8/engines";
import type { M8Input, M8Output } from "@/lib/m8/types";
import type { DAMACFacility } from "@/lib/shared/types";
import { getPreset } from "@/data/presets";
import { M8InputPanel } from "./InputPanel";
import { AlertList } from "./AlertList";
import { MitreTable } from "./MitreTable";
import { PlaybookPanel } from "./PlaybookPanel";
import { SOCDebateStream, type SynthesisResult } from "./SOCDebateStream";

const ALL_FACILITIES = (damacFacilitiesJson as unknown as { facilities: DAMACFacility[] }).facilities;

const DEFAULT_INPUT: M8Input = {
  facilityId: "uae-dxb-1",
  windowHours: 24,
  scenario: "credential-stuffing",
  sensitivity: 0.5,
};

export function M8SimulatorShell() {
  const searchParams = useSearchParams();
  const presetId = searchParams.get("preset");

  const [input, setInput] = useState<M8Input>(() => {
    if (presetId) {
      const p = getPreset(presetId);
      if (p && p.module === "m8") return p.input as M8Input;
    }
    return DEFAULT_INPUT;
  });

  const [tab, setTab] = useState(0);
  const [synthesis, setSynthesis] = useState<SynthesisResult | null>(null);
  const [selectedFinding, setSelectedFinding] = useState<string | null>(null);

  const computed = useMemo<{ ok: true; output: M8Output } | { ok: false; error: string }>(() => {
    try { return { ok: true, output: runSocAnalysis(input) }; }
    catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) }; }
  }, [input]);
  const output = computed.ok ? computed.output : null;

  useEffect(() => { setSynthesis(null); setSelectedFinding(null); }, [input]);

  const preset = presetId ? getPreset(presetId) : undefined;

  if (!output) {
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <Typography variant="h6" sx={{ color: "#EF6A6A" }}>Cannot run SOC analysis</Typography>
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
              <Chip label="M8 · SOC & Threat-Hunting" color="primary" size="small" sx={{ mb: 1 }} />
              <Typography variant="h4">{preset?.title ?? "Multi-agent threat-hunting investigation"}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {preset?.description ??
                  "Behavioral baselines + anomaly classifier + MITRE ATT&CK + D3FEND + per-finding playbooks. Multi-agent investigation triages auto-remediate / page-human / suppress."}
              </Typography>
            </Box>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="xl" sx={{ pt: 3 }}>
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Stack spacing={3}>
              <M8InputPanel value={input} onChange={setInput} facilities={ALL_FACILITIES} />
              <Box sx={{ p: 2, border: "1px solid rgba(255,255,255,0.08)", borderRadius: 1 }}>
                <Stack direction="row" spacing={2}>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" color="text.secondary">Auto</Typography>
                    <Typography variant="h6" sx={{ color: "#4ADE80" }}>{output.triageBucket.auto}</Typography>
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" color="text.secondary">Human</Typography>
                    <Typography variant="h6" sx={{ color: "#EF6A6A" }}>{output.triageBucket.human}</Typography>
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" color="text.secondary">Suppressed</Typography>
                    <Typography variant="h6" sx={{ color: "#9AA7B5" }}>{output.triageBucket.suppressed}</Typography>
                  </Box>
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
              <AlertList
                findings={output.findings}
                mitre={output.mitre}
                onSelect={setSelectedFinding}
                selectedId={selectedFinding}
              />
            </Stack>
          </Grid>

          <Grid size={{ xs: 12, md: 8 }}>
            <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
              <Tab label="MITRE map" />
              <Tab label="Playbooks" />
              <Tab label="SOC debate" />
            </Tabs>
            {tab === 0 && <MitreTable mitre={output.mitre} findings={output.findings} />}
            {tab === 1 && <PlaybookPanel playbooks={output.playbooks} findings={output.findings} selectedId={selectedFinding} />}
            {tab === 2 && (
              <SOCDebateStream output={output} presetId={presetId ?? undefined} onSynthesis={setSynthesis} />
            )}
            {tab !== 2 && synthesis && (
              <Box sx={{ mt: 2, p: 2, border: "1px solid rgba(201,166,107,0.3)", borderRadius: 1, bgcolor: "rgba(201,166,107,0.04)" }}>
                <Typography variant="caption" color="text.secondary">
                  SOC Lead · confidence {(synthesis.confidence * 100).toFixed(0)}%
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
