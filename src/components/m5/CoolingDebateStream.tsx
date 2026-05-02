"use client";

import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Alert from "@mui/material/Alert";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { callAgent, type AgentEvent } from "@/lib/shared/agent-client";
import type { M5Output } from "@/lib/m5/types";

interface Props {
  output: M5Output;
  presetId?: string;
  onSynthesis?: (s: SynthesisResult) => void;
}

export interface SynthesisResult {
  decision: string;
  confidence: number;
  dissents: string[];
  key_drivers: string[];
}

interface AgentTurn { agent: string; phase: string; text: string }

const AGENT_LABELS: Record<string, string> = {
  telemetry_watcher: "Telemetry Watcher",
  cooling_optimizer: "Cooling Optimizer",
  safety_validator: "Safety Validator",
  cooling_narrator: "Cooling Narrator",
};

const AGENT_COLORS: Record<string, string> = {
  telemetry_watcher: "#60A5FA",
  cooling_optimizer: "#4ADE80",
  safety_validator: "#EF6A6A",
  cooling_narrator: "#F4B740",
};

export function CoolingDebateStream({ output, presetId, onSynthesis }: Props) {
  const [running, setRunning] = useState(false);
  const [turns, setTurns] = useState<AgentTurn[]>([]);
  const [synthesis, setSynthesis] = useState<SynthesisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setRunning(true);
    setError(null);
    setTurns([]);
    setSynthesis(null);

    const body = {
      input: output.input,
      facility: output.facility,
      zones: output.zones,
      baselinePUE: output.baselinePUE,
      proposedPUE: output.proposedPUE,
      proposals: output.proposals,
      savings: output.savings,
      preset_id: presetId,
    };

    try {
      for await (const evt of callAgent("cooling-debate", body)) {
        handle(evt);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
    }
  };

  const handle = (evt: AgentEvent) => {
    if (evt.event === "phase") {
      const { agent, phase } = evt.data as { agent?: string; phase: string };
      if (agent) {
        setTurns((prev) => {
          if (prev.length && prev[prev.length - 1].agent === agent && prev[prev.length - 1].phase === phase) return prev;
          return [...prev, { agent, phase, text: "" }];
        });
      }
    } else if (evt.event === "token") {
      const { agent, delta } = evt.data as { agent: string; delta: string };
      setTurns((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last && last.agent === agent) next[next.length - 1] = { ...last, text: last.text + delta };
        else next.push({ agent, phase: "speaking", text: delta });
        return next;
      });
    } else if (evt.event === "done") {
      const data = evt.data as SynthesisResult | { ok?: boolean; mock?: boolean };
      if ("decision" in data) {
        setSynthesis(data);
        onSynthesis?.(data);
      }
    } else if (evt.event === "error") {
      setError((evt.data as { message: string }).message);
    }
  };

  const uniqueAgents = useMemo(() => Array.from(new Set(turns.map((t) => t.agent))), [turns]);

  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="overline" color="text.secondary">Cooling debate</Typography>
          <Typography variant="body2" color="text.secondary">
            3 analysts (Sonnet) → Cooling Narrator (Opus). Streamed via SSE.
          </Typography>
        </Box>
        <Button variant="contained" color="primary" startIcon={<PlayArrowIcon />} onClick={run} disabled={running}>
          {running ? "Running…" : synthesis ? "Re-run debate" : "Run debate"}
        </Button>
      </Stack>

      {running && <LinearProgress sx={{ mb: 2 }} />}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {uniqueAgents.length > 0 && (
        <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: "wrap", gap: 0.5 }}>
          {uniqueAgents.map((a) => (
            <Chip key={a} label={AGENT_LABELS[a] ?? a} size="small" sx={{ bgcolor: `${AGENT_COLORS[a] ?? "#999"}22`, color: AGENT_COLORS[a] ?? "#999" }} />
          ))}
        </Stack>
      )}

      <Stack spacing={2} sx={{ maxHeight: 460, overflowY: "auto", pr: 1 }}>
        {turns.map((t, i) => (
          <Box
            key={i}
            sx={{
              p: 1.5,
              borderRadius: 1,
              borderLeft: "3px solid",
              borderColor: AGENT_COLORS[t.agent] ?? "#555",
              bgcolor: "rgba(255,255,255,0.02)",
            }}
          >
            <Typography variant="caption" sx={{ color: AGENT_COLORS[t.agent] ?? "text.secondary", fontWeight: 600, letterSpacing: "0.04em" }}>
              {AGENT_LABELS[t.agent] ?? t.agent} · {t.phase}
            </Typography>
            <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", mt: 0.5 }}>
              {t.text || <em style={{ color: "#5A6472" }}>thinking…</em>}
            </Typography>
          </Box>
        ))}

        {synthesis && (
          <Box sx={{ p: 2, borderRadius: 1, border: "1px solid", borderColor: "primary.main", bgcolor: "rgba(201,166,107,0.06)" }}>
            <Typography variant="overline" color="primary.light">
              Synthesis · confidence {(synthesis.confidence * 100).toFixed(0)}%
            </Typography>
            <Typography variant="body2" sx={{ mt: 1, whiteSpace: "pre-wrap" }}>
              {synthesis.decision}
            </Typography>
            {synthesis.key_drivers?.length > 0 && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="caption" color="text.secondary">KEY DRIVERS</Typography>
                <ul style={{ margin: "4px 0 0 18px", padding: 0 }}>
                  {synthesis.key_drivers.map((d) => (
                    <li key={d}><Typography variant="body2">{d}</Typography></li>
                  ))}
                </ul>
              </Box>
            )}
            {synthesis.dissents?.length > 0 && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="caption" color="text.secondary">DISSENTS</Typography>
                <ul style={{ margin: "4px 0 0 18px", padding: 0 }}>
                  {synthesis.dissents.map((d) => (
                    <li key={d}><Typography variant="body2">{d}</Typography></li>
                  ))}
                </ul>
              </Box>
            )}
          </Box>
        )}
      </Stack>
    </Paper>
  );
}
