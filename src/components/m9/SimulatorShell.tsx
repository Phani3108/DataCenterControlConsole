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
import { runCapacityCopilot } from "@/lib/m9/engines";
import type { CapacityAnswer, M9Input } from "@/lib/m9/types";
import { getPreset } from "@/data/presets";
import { QuestionPanel } from "./QuestionPanel";
import { FacilityCards } from "./FacilityCards";
import { PricingTable } from "./PricingTable";
import { TenantDebateStream, type SynthesisResult } from "./TenantDebateStream";
import { FollowUpChat } from "./FollowUpChat";

const DEFAULT_INPUT: M9Input = {
  question: "Can I add 2 MW in Riyadh by Q3 2026 for fintech inference?",
  constraints: { sovereignty: "data-resident" },
};

export function M9SimulatorShell() {
  const searchParams = useSearchParams();
  const presetId = searchParams.get("preset");

  const [input, setInput] = useState<M9Input>(() => {
    if (presetId) {
      const p = getPreset(presetId);
      if (p && p.module === "m9") return p.input as M9Input;
    }
    return DEFAULT_INPUT;
  });

  const [tab, setTab] = useState(0);
  const [synthesis, setSynthesis] = useState<SynthesisResult | null>(null);

  const computed = useMemo<{ ok: true; output: CapacityAnswer } | { ok: false; error: string }>(() => {
    try { return { ok: true, output: runCapacityCopilot(input) }; }
    catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) }; }
  }, [input]);
  const output = computed.ok ? computed.output : null;

  useEffect(() => { setSynthesis(null); }, [input]);

  const preset = presetId ? getPreset(presetId) : undefined;

  if (!output) {
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <Typography variant="h6" sx={{ color: "#EF6A6A" }}>Cannot run capacity copilot</Typography>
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
              <Chip label="M9 · Tenant Capacity Copilot" color="primary" size="small" sx={{ mb: 1 }} />
              <Typography variant="h4">{preset?.title ?? "Tenant capacity Q&A"}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {preset?.description ??
                  "Natural-language Q&A: facility fit + construction-cycle estimate + pricing in 30 minutes (vs. 8–48h traditional cycle). Multi-agent debate composes the customer-facing answer."}
              </Typography>
            </Box>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="xl" sx={{ pt: 3 }}>
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 5 }}>
            <Stack spacing={3}>
              <QuestionPanel
                value={input}
                onChange={(v) => setInput(v)}
              />
              <Box sx={{ p: 2, border: "1px solid rgba(255,255,255,0.08)", borderRadius: 1 }}>
                <Typography variant="overline" color="text.secondary">Intent extraction</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                  Confidence {(output.intent.confidence * 100).toFixed(0)}% · {output.intent.rationale}
                </Typography>
                <Stack direction="row" spacing={2} sx={{ mt: 1, flexWrap: "wrap", gap: 1 }}>
                  {output.intent.inferredTargetMW != null && <Chip size="small" label={`${output.intent.inferredTargetMW} MW`} />}
                  {output.intent.inferredRegion && <Chip size="small" label={output.intent.inferredRegion} />}
                  {output.intent.inferredDeadline && <Chip size="small" label={`by ${output.intent.inferredDeadline}`} />}
                  {output.intent.inferredCountries?.map((c) => <Chip key={c} size="small" label={c} variant="outlined" />)}
                </Stack>
              </Box>
              {output.blockingFlags.length > 0 && (
                <Box sx={{ p: 2, borderRadius: 1, border: "1px solid rgba(244,183,64,0.4)", bgcolor: "rgba(244,183,64,0.04)" }}>
                  <Typography variant="overline" sx={{ color: "#F4B740" }}>Notes</Typography>
                  <Stack spacing={0.5} sx={{ mt: 0.5 }}>
                    {output.blockingFlags.map((f) => (
                      <Typography key={f} variant="caption" color="text.secondary">· {f}</Typography>
                    ))}
                  </Stack>
                </Box>
              )}
            </Stack>
          </Grid>

          <Grid size={{ xs: 12, md: 7 }}>
            <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
              <Tab label="Facility shortlist" />
              <Tab label="Pricing & timeline" />
              <Tab label="Agent debate" />
              <Tab label="Follow-up" />
            </Tabs>
            {tab === 0 && <FacilityCards fits={output.facilityFits} recommendedIds={output.recommendedFacilityIds} />}
            {tab === 1 && <PricingTable pricing={output.pricing} construction={output.construction} />}
            {tab === 2 && (
              <TenantDebateStream answer={output} presetId={presetId ?? undefined} onSynthesis={setSynthesis} />
            )}
            {tab === 3 && <FollowUpChat answer={output} />}
            {tab < 2 && synthesis && (
              <Box sx={{ mt: 2, p: 2, border: "1px solid rgba(201,166,107,0.3)", borderRadius: 1, bgcolor: "rgba(201,166,107,0.04)" }}>
                <Typography variant="caption" color="text.secondary">
                  Tenant Liaison · confidence {(synthesis.confidence * 100).toFixed(0)}%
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
