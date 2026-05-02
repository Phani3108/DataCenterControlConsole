"use client";

import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import FormControlLabel from "@mui/material/FormControlLabel";
import Switch from "@mui/material/Switch";
import Alert from "@mui/material/Alert";
import LinearProgress from "@mui/material/LinearProgress";
import Link from "@mui/material/Link";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import SaveIcon from "@mui/icons-material/Save";
import CableIcon from "@mui/icons-material/Cable";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import { StatusBadge } from "./StatusBadge";
import type { IntegrationDefinition, IntegrationValues, TestResult } from "@/lib/integrations/types";

interface Props {
  def: IntegrationDefinition;
  values: IntegrationValues;
  lastTest?: TestResult;
  onSave: (next: IntegrationValues) => void;
  onTest: (values: IntegrationValues) => Promise<TestResult>;
  onClear: () => void;
}

const CATEGORY_LABEL: Record<string, string> = {
  "ai-platform": "AI · model provider",
  backend: "Backend · agent runtime",
  "data-feed": "Data feed",
  database: "Database",
  cache: "Cache",
  storage: "Object storage",
  messaging: "Messaging",
  deploy: "Deploy",
};

export function IntegrationCard({ def, values: initial, lastTest, onSave, onTest, onClear }: Props) {
  const [draft, setDraft] = useState<IntegrationValues>(initial);
  const [reveal, setReveal] = useState<Record<string, boolean>>({});
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => { setDraft(initial); }, [initial]);

  const dirty = Object.keys(draft).some((k) => (draft[k] ?? "") !== (initial[k] ?? "")) ||
                Object.keys(initial).some((k) => (draft[k] ?? "") !== (initial[k] ?? ""));

  const requiredFilled = def.fields.every((f) => !f.required || (draft[f.id] ?? "").trim().length > 0);
  const configured = def.fields.every((f) => !f.required || (initial[f.id] ?? "").trim().length > 0);

  const save = () => {
    onSave(draft);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1500);
  };

  const test = async () => {
    setRunning(true);
    setError(null);
    try {
      // Save the draft first so subsequent FE→BE forwards use it.
      onSave(draft);
      const result = await onTest(draft);
      if (!result.ok) setError(result.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
    }
  };

  return (
    <Paper
      elevation={0}
      sx={{
        p: 3,
        border: "1px solid rgba(255,255,255,0.08)",
        borderColor: lastTest?.ok ? "rgba(74,222,128,0.2)" : lastTest && !lastTest.ok ? "rgba(239,106,106,0.25)" : "rgba(255,255,255,0.08)",
        bgcolor: "rgba(255,255,255,0.015)",
      }}
    >
      <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={2} sx={{ mb: 2 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 0.5, flexWrap: "wrap", gap: 0.5 }}>
            <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: "0.08em" }}>
              {CATEGORY_LABEL[def.category] ?? def.category}
            </Typography>
            <StatusBadge configured={configured} required={def.required} lastTest={lastTest} />
            {def.required && (
              <Typography variant="caption" sx={{ color: "#F4B740" }}>required</Typography>
            )}
          </Stack>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>{def.name}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {def.description}
          </Typography>
        </Box>
        {def.docsUrl && (
          <Link
            href={def.docsUrl}
            target="_blank"
            rel="noreferrer"
            underline="none"
            sx={{ color: "text.secondary", flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 0.5, fontSize: 12 }}
          >
            docs <OpenInNewIcon sx={{ fontSize: 14 }} />
          </Link>
        )}
      </Stack>

      <Stack spacing={2}>
        {def.fields.map((f) => {
          const value = draft[f.id] ?? f.defaultValue ?? "";
          const showSecret = !!reveal[f.id];
          if (f.kind === "toggle") {
            return (
              <FormControlLabel
                key={f.id}
                control={
                  <Switch
                    checked={value === "true"}
                    onChange={(e) => setDraft({ ...draft, [f.id]: e.target.checked ? "true" : "false" })}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{f.label}</Typography>
                    {f.help && <Typography variant="caption" color="text.secondary">{f.help}</Typography>}
                  </Box>
                }
                sx={{ m: 0, display: "flex", alignItems: "flex-start", gap: 1 }}
              />
            );
          }
          return (
            <TextField
              key={f.id}
              label={f.label + (f.required ? " *" : "")}
              type={f.secret && !showSecret ? "password" : "text"}
              size="small"
              value={value}
              onChange={(e) => setDraft({ ...draft, [f.id]: e.target.value })}
              placeholder={f.placeholder}
              fullWidth
              autoComplete="off"
              spellCheck={false}
              helperText={
                f.envName
                  ? `${f.help ? f.help + " · " : ""}backend fallback: ${f.envName}`
                  : f.help
              }
              FormHelperTextProps={{ sx: { fontSize: 11, color: "text.secondary" } }}
              InputProps={{
                sx: { fontFamily: f.secret ? "monospace" : undefined, fontSize: f.secret ? 12 : undefined },
                endAdornment: f.secret ? (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      onClick={() => setReveal((r) => ({ ...r, [f.id]: !r[f.id] }))}
                      aria-label={showSecret ? "hide" : "reveal"}
                    >
                      {showSecret ? <VisibilityOffIcon sx={{ fontSize: 18 }} /> : <VisibilityIcon sx={{ fontSize: 18 }} />}
                    </IconButton>
                  </InputAdornment>
                ) : undefined,
              }}
            />
          );
        })}
      </Stack>

      {running && <LinearProgress sx={{ mt: 2 }} />}

      {error && (
        <Alert severity="error" sx={{ mt: 2, fontSize: 12 }}>{error}</Alert>
      )}
      {lastTest && !error && !running && (
        <Alert
          severity={lastTest.ok ? "success" : "error"}
          sx={{ mt: 2, fontSize: 12 }}
        >
          <strong>{lastTest.ok ? "OK" : "Failed"}:</strong> {lastTest.message}
          {lastTest.detail && Object.keys(lastTest.detail).length > 0 && (
            <Box component="pre" sx={{ m: 0, mt: 0.5, fontSize: 11, color: "text.secondary" }}>
              {Object.entries(lastTest.detail).map(([k, v]) => `${k}: ${v}`).join("\n")}
            </Box>
          )}
        </Alert>
      )}
      {savedFlash && (
        <Alert severity="info" sx={{ mt: 2, fontSize: 12 }}>Saved to this browser.</Alert>
      )}

      <Stack direction="row" spacing={1.5} sx={{ mt: 2.5 }}>
        <Button
          variant="contained"
          color="primary"
          startIcon={<SaveIcon />}
          onClick={save}
          disabled={!dirty}
        >
          Save
        </Button>
        <Button
          variant="outlined"
          color="inherit"
          startIcon={<CableIcon />}
          onClick={test}
          disabled={running || !requiredFilled}
          sx={{ borderColor: "rgba(255,255,255,0.18)" }}
        >
          {running ? "Testing…" : "Test connection"}
        </Button>
        <Box sx={{ flex: 1 }} />
        <Button
          variant="text"
          size="small"
          startIcon={<RestartAltIcon sx={{ fontSize: 16 }} />}
          onClick={onClear}
          sx={{ color: "text.secondary", "&:hover": { color: "#EF6A6A" } }}
        >
          Clear
        </Button>
      </Stack>
    </Paper>
  );
}
