"use client";

import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import ClearAllIcon from "@mui/icons-material/ClearAll";

const STORAGE_KEY = "dct.error-log.v1";
const MAX = 50;

export interface ErrorLogEntry {
  id: string;
  ts: string;            // ISO
  source: string;        // "anthropic", "fastapi proxy", "cooling-debate", etc.
  message: string;
  detail?: string;
}

/** Append-only log helper used across the app. */
export function logError(source: string, message: string, detail?: string) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const arr: ErrorLogEntry[] = raw ? JSON.parse(raw) : [];
    arr.unshift({
      id: `e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      ts: new Date().toISOString(),
      source,
      message,
      detail,
    });
    while (arr.length > MAX) arr.pop();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
    window.dispatchEvent(new CustomEvent("dct:error-log-changed"));
  } catch {
    /* swallow */
  }
}

export function readErrorLog(): ErrorLogEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ErrorLogEntry[]) : [];
  } catch {
    return [];
  }
}

export function clearErrorLog() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new CustomEvent("dct:error-log-changed"));
}

export function ErrorConsole() {
  const [entries, setEntries] = useState<ErrorLogEntry[]>([]);

  useEffect(() => {
    const refresh = () => setEntries(readErrorLog());
    refresh();
    window.addEventListener("dct:error-log-changed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("dct:error-log-changed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
        <Box>
          <Typography variant="overline" color="text.secondary">Error console</Typography>
          <Typography variant="body2" color="text.secondary">
            Last {MAX} errors from agent calls, integration tests, and proxy failures. Stored locally.
          </Typography>
        </Box>
        <Button
          size="small"
          variant="text"
          color="inherit"
          startIcon={<ClearAllIcon sx={{ fontSize: 16 }} />}
          onClick={clearErrorLog}
          disabled={entries.length === 0}
          sx={{ color: "text.secondary" }}
        >
          Clear
        </Button>
      </Stack>

      {entries.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ fontStyle: "italic", py: 2 }}>
          No errors logged. Things look healthy.
        </Typography>
      ) : (
        <Stack spacing={0.75} sx={{ maxHeight: 360, overflowY: "auto", pr: 1 }}>
          {entries.map((e) => (
            <Box
              key={e.id}
              sx={{
                p: 1.25,
                borderRadius: 0.5,
                borderLeft: "3px solid #EF6A6A",
                bgcolor: "rgba(239,106,106,0.04)",
                fontFamily: "monospace",
                fontSize: 11,
              }}
            >
              <Stack direction="row" spacing={1.5} sx={{ color: "text.secondary" }}>
                <span>{new Date(e.ts).toLocaleTimeString()}</span>
                <span style={{ color: "#F4B740" }}>{e.source}</span>
              </Stack>
              <Box sx={{ color: "text.primary", mt: 0.25 }}>{e.message}</Box>
              {e.detail && (
                <Box component="pre" sx={{ m: 0, mt: 0.5, fontSize: 10, color: "text.secondary", whiteSpace: "pre-wrap" }}>
                  {e.detail}
                </Box>
              )}
            </Box>
          ))}
        </Stack>
      )}
    </Paper>
  );
}
