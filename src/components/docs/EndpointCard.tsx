"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";

interface ResponseEvent {
  event: "phase" | "token" | "done" | "error";
  data: string;
}

interface Props {
  id: string;
  method: "GET" | "POST";
  path: string;
  module?: string;
  summary: string;
  description?: string;
  body?: string;
  response?: string;
  events?: ResponseEvent[];
  caching?: string;
  notes?: string;
}

const METHOD_COLORS: Record<string, string> = {
  GET: "#60A5FA",
  POST: "#4ADE80",
};

const EVENT_COLORS: Record<string, string> = {
  phase: "#60A5FA",
  token: "#C9A66B",
  done: "#4ADE80",
  error: "#EF6A6A",
};

export function EndpointCard({
  id,
  method,
  path,
  module,
  summary,
  description,
  body,
  response,
  events,
  caching,
  notes,
}: Props) {
  return (
    <Paper
      id={id}
      elevation={0}
      sx={{
        p: 3,
        mb: 3,
        scrollMarginTop: 80,
        border: "1px solid rgba(255,255,255,0.08)",
        bgcolor: "rgba(255,255,255,0.015)",
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 1, flexWrap: "wrap", gap: 0.5 }}>
        <Chip
          label={method}
          size="small"
          sx={{
            height: 22,
            fontFamily: "monospace",
            fontWeight: 700,
            fontSize: 11,
            color: METHOD_COLORS[method],
            bgcolor: `${METHOD_COLORS[method]}22`,
            border: `1px solid ${METHOD_COLORS[method]}44`,
            letterSpacing: "0.04em",
          }}
        />
        <Typography
          component="code"
          sx={{ fontFamily: "monospace", fontSize: 13, color: "text.primary" }}
        >
          {path}
        </Typography>
        {module && (
          <Chip
            label={module}
            size="small"
            sx={{ height: 18, fontSize: 10, color: "text.secondary", bgcolor: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)" }}
          />
        )}
      </Stack>

      <Typography variant="body1" sx={{ mb: description ? 1 : 2 }}>
        {summary}
      </Typography>
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.6 }}>
          {description}
        </Typography>
      )}

      {body && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="overline" color="text.secondary" sx={{ display: "block", mb: 0.5 }}>
            Request body
          </Typography>
          <Box
            component="pre"
            sx={{
              m: 0, p: 1.5, borderRadius: 0.5, fontSize: 11.5, fontFamily: "monospace",
              bgcolor: "rgba(0,0,0,0.4)", border: "1px solid rgba(255,255,255,0.08)",
              overflowX: "auto", color: "#E8EEF5", lineHeight: 1.55,
            }}
          >
            <code>{body}</code>
          </Box>
        </Box>
      )}

      {response && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="overline" color="text.secondary" sx={{ display: "block", mb: 0.5 }}>
            Response
          </Typography>
          <Box
            component="pre"
            sx={{
              m: 0, p: 1.5, borderRadius: 0.5, fontSize: 11.5, fontFamily: "monospace",
              bgcolor: "rgba(0,0,0,0.4)", border: "1px solid rgba(255,255,255,0.08)",
              overflowX: "auto", color: "#E8EEF5", lineHeight: 1.55,
            }}
          >
            <code>{response}</code>
          </Box>
        </Box>
      )}

      {events && events.length > 0 && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="overline" color="text.secondary" sx={{ display: "block", mb: 0.5 }}>
            SSE event stream
          </Typography>
          <Stack spacing={0.75}>
            {events.map((e, i) => (
              <Box
                key={i}
                sx={{
                  borderLeft: `3px solid ${EVENT_COLORS[e.event]}`,
                  bgcolor: "rgba(0,0,0,0.4)",
                  border: "1px solid rgba(255,255,255,0.06)",
                  borderRadius: 0.5,
                  p: 1.25,
                  fontFamily: "monospace",
                  fontSize: 11,
                }}
              >
                <Typography
                  component="span"
                  sx={{ color: EVENT_COLORS[e.event], fontWeight: 700, fontSize: 10, letterSpacing: "0.06em", textTransform: "uppercase" }}
                >
                  event: {e.event}
                </Typography>
                <Box component="pre" sx={{ m: 0, mt: 0.5, color: "#E8EEF5", whiteSpace: "pre-wrap" }}>
                  <code>data: {e.data}</code>
                </Box>
              </Box>
            ))}
          </Stack>
        </Box>
      )}

      {caching && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
          <strong>Caching: </strong> {caching}
        </Typography>
      )}

      {notes && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
          <strong>Notes: </strong> {notes}
        </Typography>
      )}
    </Paper>
  );
}
