"use client";

import { useState } from "react";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import Alert from "@mui/material/Alert";
import SendIcon from "@mui/icons-material/Send";
import { callAgent } from "@/lib/shared/agent-client";
import type { CapacityAnswer } from "@/lib/m9/types";

interface Msg { role: "user" | "assistant"; text: string }

interface Props {
  answer: CapacityAnswer;
}

const SUGGESTIONS = [
  "What changes if I push to 5 MW instead of 2?",
  "Compare Riyadh-1 vs Dammam-1 on PUE.",
  "What's the impact of Q4 instead of Q3?",
  "Which workloads can run there with EU customer data?",
];

/**
 * Follow-up chat that calls the /capacity-chat single-turn endpoint.
 * Grounded on the same CapacityAnswer the debate used; lets the customer
 * keep iterating after the headline answer ships.
 */
export function FollowUpChat({ answer }: Props) {
  const [draft, setDraft] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (q?: string) => {
    const question = (q ?? draft).trim();
    if (!question) return;
    setDraft("");
    setError(null);
    setMsgs((prev) => [...prev, { role: "user", text: question }, { role: "assistant", text: "" }]);
    setRunning(true);
    try {
      for await (const evt of callAgent("capacity-chat", { question, answer })) {
        if (evt.event === "token") {
          const { delta } = evt.data as { delta: string };
          setMsgs((prev) => {
            const next = [...prev];
            const last = next[next.length - 1];
            next[next.length - 1] = { ...last, text: last.text + delta };
            return next;
          });
        } else if (evt.event === "error") {
          setError((evt.data as { message: string }).message);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
    }
  };

  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Typography variant="overline" color="text.secondary">Follow-up</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Ask Tenant Liaison (Opus) anything about this answer. Single-turn, grounded on the capacity packet above.
      </Typography>

      {msgs.length === 0 && (
        <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: "wrap", gap: 1 }}>
          {SUGGESTIONS.map((s) => (
            <Button key={s} size="small" variant="outlined" onClick={() => send(s)} disabled={running}>{s}</Button>
          ))}
        </Stack>
      )}

      <Stack spacing={1.5} sx={{ mb: 2, maxHeight: 360, overflowY: "auto" }}>
        {msgs.map((m, i) => (
          <Box
            key={i}
            sx={{
              p: 1.5,
              borderRadius: 1,
              bgcolor: m.role === "user" ? "rgba(96,165,250,0.08)" : "rgba(255,255,255,0.02)",
              borderLeft: `3px solid ${m.role === "user" ? "#60A5FA" : "#F4B740"}`,
            }}
          >
            <Typography variant="caption" sx={{ color: m.role === "user" ? "#60A5FA" : "primary.light", fontWeight: 600 }}>
              {m.role === "user" ? "YOU" : "TENANT LIAISON"}
            </Typography>
            <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", mt: 0.5 }}>
              {m.text || <em style={{ color: "#5A6472" }}>thinking…</em>}
            </Typography>
          </Box>
        ))}
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Stack direction="row" spacing={1}>
        <TextField
          size="small"
          fullWidth
          placeholder="Ask a follow-up…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          disabled={running}
        />
        <Button variant="contained" color="primary" onClick={() => send()} disabled={running || !draft.trim()} endIcon={<SendIcon />}>
          Ask
        </Button>
      </Stack>
    </Paper>
  );
}
