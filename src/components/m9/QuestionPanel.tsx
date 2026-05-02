"use client";

import { useState } from "react";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import SendIcon from "@mui/icons-material/Send";
import type { M9Input } from "@/lib/m9/types";

interface Props {
  value: M9Input;
  onChange: (next: M9Input) => void;
  onSubmit?: () => void;
}

const SUGGESTIONS = [
  "Can I add 2 MW in Riyadh by Q3 2026?",
  "Where can I deploy 40 MW for B200 training in 12 months?",
  "Need 8 MW in EU for inference, EU customer data residency required.",
  "What's the cheapest 5 MW we can land before end of year?",
  "Indonesia 20 MW for hyperscale training — feasible?",
];

export function QuestionPanel({ value, onChange, onSubmit }: Props) {
  const [draft, setDraft] = useState(value.question);
  const submit = (q?: string) => {
    const next = (q ?? draft).trim();
    if (!next) return;
    onChange({ ...value, question: next });
    onSubmit?.();
  };
  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Typography variant="overline" color="text.secondary">Customer question</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Natural-language. Engines extract intent (MW, region, deadline, sovereignty); agents produce the response.
      </Typography>
      <TextField
        size="small"
        fullWidth
        multiline
        minRows={2}
        maxRows={5}
        placeholder="Ask the tenant copilot…"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        sx={{ mb: 1.5 }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: "wrap", gap: 1 }}>
        {SUGGESTIONS.map((s) => (
          <Chip key={s} label={s} size="small" onClick={() => { setDraft(s); submit(s); }} sx={{ cursor: "pointer" }} />
        ))}
      </Stack>
      <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
        <Button variant="contained" color="primary" endIcon={<SendIcon />} onClick={() => submit()}>
          Run
        </Button>
      </Box>
    </Paper>
  );
}
