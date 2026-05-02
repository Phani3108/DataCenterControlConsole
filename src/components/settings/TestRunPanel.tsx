"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Alert from "@mui/material/Alert";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { callAgent } from "@/lib/shared/agent-client";
import { logError } from "./ErrorConsole";

interface RunDef {
  label: string;
  endpoint: string;
  body: Record<string, unknown>;
}

const RUNS: RunDef[] = [
  {
    label: "M5 cooling debate · jakarta-2 summer peak",
    endpoint: "cooling-debate",
    body: {
      input: { facilityId: "jakarta-2", hourOfDay: 14, ambientTempC: 33, itLoadMW: 18, aiTrainingShare: 0.7, aggressiveness: 0.55 },
      facility: {}, zones: [], baselinePUE: {}, proposedPUE: {}, proposals: [], savings: {},
      preset_id: "m5-jakarta-2-summer-peak",
    },
  },
  {
    label: "M6 capacity debate · loudoun GB200 pod",
    endpoint: "capacity-debate",
    body: {
      input: { facilityId: "us-va-1", workload: { name: "smoke", gpu: "GB200-NVL72", systems: 4, requiresDLC: true, n1Critical: false } },
      facility: {}, allocations: [], phaseBalance: {}, redundancy: {}, thermal: {}, blockingFlags: [],
      totalRequestedMW: 0, totalAllocatedMW: 0, shortfallMW: 0,
      preset_id: "m6-loudoun-gb200-pod",
    },
  },
  {
    label: "M7 fleet debate · TX B200 throttle",
    endpoint: "fleet-debate",
    body: {
      input: { facilityId: "us-tx-1", fleetGpu: "B200", fleetSize: 64, windowHours: 24, workloadMix: "training-pretraining", stressScenario: "thermal-throttle-row" },
      utilization: {}, throttle: {}, errors: {}, recommendations: [], blockingFlags: [], expectedThroughputGainPct: 0,
      preset_id: "m7-tx-b200-throttle",
    },
  },
  {
    label: "M8 SOC debate · Dubai cred-stuff",
    endpoint: "soc-debate",
    body: {
      input: { facilityId: "uae-dxb-1", windowHours: 24, scenario: "credential-stuffing", sensitivity: 0.55 },
      facility: {}, events: [], baselines: [], findings: [], mitre: [], playbooks: [],
      triageBucket: { auto: 0, human: 0, suppressed: 0 }, blockingFlags: [],
      preset_id: "m8-uae-credstuff",
    },
  },
  {
    label: "M9 tenant follow-up chat · Riyadh 2 MW",
    endpoint: "capacity-chat",
    body: {
      question: "Quick smoke test — please respond with one short sentence.",
      answer: { question: "smoke", intent: { confidence: 0 }, facilityFits: [], recommendedFacilityIds: [], construction: {}, pricing: [], blockingFlags: [], groundedSummary: "" },
    },
  },
];

interface RunOutcome {
  label: string;
  ok: boolean;
  message: string;
  preview?: string;
  ms: number;
}

export function TestRunPanel() {
  const [running, setRunning] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<RunOutcome[]>([]);

  const runOne = async (def: RunDef) => {
    setRunning(def.label);
    const start = performance.now();
    let frames = 0;
    let preview = "";
    let firstError: string | null = null;
    try {
      for await (const evt of callAgent(def.endpoint, def.body)) {
        frames += 1;
        if (evt.event === "token" && preview.length < 220) {
          const delta = (evt.data as { delta?: string }).delta ?? "";
          preview += delta;
        } else if (evt.event === "error") {
          firstError = (evt.data as { message?: string }).message ?? "agent error";
        }
        if (frames > 200) break;
      }
    } catch (e) {
      firstError = e instanceof Error ? e.message : String(e);
    }
    const ms = Math.round(performance.now() - start);
    if (firstError) logError(def.endpoint, firstError);
    setOutcomes((prev) => [
      {
        label: def.label,
        ok: !firstError && frames > 0,
        ms,
        message: firstError ? firstError : `${frames} SSE frames in ${ms} ms`,
        preview: preview.slice(0, 220),
      },
      ...prev.filter((o) => o.label !== def.label),
    ]);
    setRunning(null);
  };

  const runAll = async () => {
    for (const def of RUNS) await runOne(def);
  };

  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
        <Box>
          <Typography variant="overline" color="text.secondary">Test runs</Typography>
          <Typography variant="body2" color="text.secondary">
            One-click smoke tests through the proxy. Honors the FE-stored credentials + sandbox toggle.
          </Typography>
        </Box>
        <Button
          variant="contained"
          color="primary"
          startIcon={<PlayArrowIcon />}
          onClick={runAll}
          disabled={!!running}
          size="small"
        >
          Run all
        </Button>
      </Stack>

      {running && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="caption" color="text.secondary">Running: {running}</Typography>
          <LinearProgress sx={{ mt: 0.5 }} />
        </Box>
      )}

      <Stack spacing={1.2}>
        {RUNS.map((r) => {
          const o = outcomes.find((x) => x.label === r.label);
          return (
            <Box
              key={r.label}
              sx={{
                p: 1.5,
                borderRadius: 0.5,
                border: "1px solid",
                borderColor: o ? (o.ok ? "rgba(74,222,128,0.3)" : "rgba(239,106,106,0.3)") : "rgba(255,255,255,0.06)",
                bgcolor: o ? (o.ok ? "rgba(74,222,128,0.04)" : "rgba(239,106,106,0.04)") : "rgba(255,255,255,0.02)",
              }}
            >
              <Stack direction="row" alignItems="center" spacing={1.5}>
                <Typography variant="body2" sx={{ flex: 1, fontFamily: "monospace", fontSize: 12 }}>{r.label}</Typography>
                {o && (
                  <Typography
                    variant="caption"
                    sx={{ color: o.ok ? "#4ADE80" : "#EF6A6A", fontWeight: 600 }}
                  >
                    {o.ok ? "OK" : "FAIL"} · {o.ms} ms
                  </Typography>
                )}
                <Button
                  size="small"
                  variant="text"
                  startIcon={<PlayArrowIcon sx={{ fontSize: 16 }} />}
                  onClick={() => runOne(r)}
                  disabled={!!running}
                >
                  Run
                </Button>
              </Stack>
              {o && (
                <Box sx={{ mt: 0.5 }}>
                  <Typography variant="caption" color="text.secondary">{o.message}</Typography>
                  {o.preview && (
                    <Box component="pre" sx={{ m: 0, mt: 0.5, fontSize: 11, color: "text.secondary", whiteSpace: "pre-wrap" }}>
                      {o.preview}{o.preview.length >= 220 ? "…" : ""}
                    </Box>
                  )}
                </Box>
              )}
            </Box>
          );
        })}
      </Stack>

      {outcomes.length === 0 && !running && (
        <Alert severity="info" sx={{ mt: 2, fontSize: 12 }}>
          Click <em>Run all</em> to verify the wiring across all five new agents.
          With sandbox/mock mode ON, calls return canned SSE; with it OFF and Anthropic configured, you&apos;ll see real agent reasoning stream.
        </Alert>
      )}
    </Paper>
  );
}
