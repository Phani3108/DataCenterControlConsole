"use client";

import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Tooltip from "@mui/material/Tooltip";
import type { TestResult } from "@/lib/integrations/types";

interface Props {
  configured: boolean;
  required: boolean;
  lastTest?: TestResult;
}

/**
 * Three-state badge:
 *   - not configured            → grey "—"
 *   - configured, untested      → blue "set"
 *   - tested OK                 → green "live · NNNms"
 *   - tested fail               → red "failed"
 */
export function StatusBadge({ configured, required, lastTest }: Props) {
  let label = "not set";
  let color = "#5A6472";
  let bg = "rgba(255,255,255,0.04)";
  let title = required ? "Required integration." : "Optional integration.";

  if (lastTest) {
    if (lastTest.ok) {
      label = lastTest.latencyMs ? `live · ${lastTest.latencyMs} ms` : "live";
      color = "#4ADE80";
      bg = "rgba(74,222,128,0.12)";
      title = `Last test ${lastTest.timestamp}: ${lastTest.message}`;
    } else {
      label = "failed";
      color = "#EF6A6A";
      bg = "rgba(239,106,106,0.12)";
      title = `Last test ${lastTest.timestamp}: ${lastTest.message}`;
    }
  } else if (configured) {
    label = "set · untested";
    color = "#60A5FA";
    bg = "rgba(96,165,250,0.12)";
    title = required
      ? "Required integration is set but not yet test-pinged."
      : "Optional integration is set but not yet test-pinged.";
  } else if (required) {
    label = "missing";
    color = "#F4B740";
    bg = "rgba(244,183,64,0.16)";
    title = "Required integration. Click to configure.";
  }

  return (
    <Tooltip title={title} arrow>
      <Box component="span" sx={{ display: "inline-flex", alignItems: "center" }}>
        <Chip
          size="small"
          label={label}
          sx={{
            height: 20,
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: "0.04em",
            color,
            bgcolor: bg,
            border: `1px solid ${color}33`,
          }}
        />
      </Box>
    </Tooltip>
  );
}
