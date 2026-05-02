"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import type { AnomalyFinding, InvestigationPlaybook } from "@/lib/m8/types";

interface Props {
  playbooks: InvestigationPlaybook[];
  findings: AnomalyFinding[];
  selectedId?: string | null;
}

const ACTION_COLORS: Record<string, string> = {
  "verify-identity-mfa": "#60A5FA",
  "rotate-credentials": "#C9A66B",
  "isolate-host": "#EF6A6A",
  "revoke-session": "#F4B740",
  "snapshot-evidence": "#9AA7B5",
  "page-oncall": "#B91C1C",
  "open-jira": "#4ADE80",
  "block-egress-cidr": "#EF6A6A",
};

export function PlaybookPanel({ playbooks, findings, selectedId }: Props) {
  const findingsById = Object.fromEntries(findings.map((f) => [f.id, f]));
  const visible = selectedId ? playbooks.filter((p) => p.findingId === selectedId) : playbooks;

  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Typography variant="overline" color="text.secondary">Investigation playbooks</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Per-finding remediation steps. Steps marked <em>human</em> require sign-off.
      </Typography>

      {visible.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          {selectedId ? "No playbook for this finding." : "No playbooks generated."}
        </Typography>
      )}

      <Stack spacing={2}>
        {visible.map((p) => {
          const f = findingsById[p.findingId];
          return (
            <Box key={p.findingId} sx={{ p: 2, borderRadius: 1, border: "1px solid rgba(255,255,255,0.06)", bgcolor: "rgba(255,255,255,0.02)" }}>
              <Stack direction="row" alignItems="baseline" spacing={1.5} sx={{ mb: 1 }}>
                <Typography variant="body2" fontWeight={700}>{f?.title ?? p.findingId}</Typography>
                <Typography variant="caption" color="text.secondary">
                  − {p.expectedDwellTimeReductionMin} min dwell
                </Typography>
              </Stack>
              <Stack spacing={0.8}>
                {p.steps.map((s) => (
                  <Stack key={s.ord} direction="row" spacing={1.5} alignItems="flex-start">
                    <Box
                      sx={{
                        width: 22, height: 22, borderRadius: "50%",
                        bgcolor: "rgba(255,255,255,0.04)",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 11, fontWeight: 700,
                        color: "text.secondary",
                        flexShrink: 0,
                      }}
                    >{s.ord}</Box>
                    <Box sx={{ flex: 1 }}>
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: "wrap", gap: 0.5 }}>
                        <Chip
                          size="small"
                          label={s.action}
                          sx={{ height: 18, fontSize: 10, bgcolor: `${ACTION_COLORS[s.action] ?? "#999"}22`, color: ACTION_COLORS[s.action] ?? "#999" }}
                        />
                        <Typography variant="caption" color="text.secondary">→ {s.target}</Typography>
                        {s.requiresHumanApproval && (
                          <Chip size="small" label="human" sx={{ height: 16, fontSize: 9, bgcolor: "rgba(239,106,106,0.16)", color: "#EF6A6A" }} />
                        )}
                      </Stack>
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                        {s.rationale}
                      </Typography>
                    </Box>
                  </Stack>
                ))}
              </Stack>
            </Box>
          );
        })}
      </Stack>
    </Paper>
  );
}
