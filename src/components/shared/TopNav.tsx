"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import SettingsIcon from "@mui/icons-material/Settings";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import ApiIcon from "@mui/icons-material/Api";
import { readBundle } from "@/lib/integrations/storage";
import { INTEGRATIONS } from "@/lib/integrations/registry";

/**
 * Floating top-right nav. Shows live integration count + quick links to
 * Settings, Developer Guide, and API Reference. Fixed-positioned so it's
 * available from every page; does not occupy layout flow.
 */
export function TopNav() {
  const [counts, setCounts] = useState({ live: 0, missing: 0, failing: 0 });

  useEffect(() => {
    const refresh = () => {
      const b = readBundle();
      let live = 0;
      let missing = 0;
      let failing = 0;
      for (const def of INTEGRATIONS) {
        const st = b.byId[def.id];
        if (st?.lastTest?.ok) live += 1;
        else if (st?.lastTest && !st.lastTest.ok) failing += 1;
        else if (def.required) {
          const filled = def.fields.every((f) => !f.required || (st?.values[f.id] ?? "").trim().length > 0);
          if (!filled) missing += 1;
        }
      }
      setCounts({ live, missing, failing });
    };
    refresh();
    window.addEventListener("dct:integrations-changed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("dct:integrations-changed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const dotColor = counts.failing > 0
    ? "#EF6A6A"
    : counts.missing > 0
      ? "#F4B740"
      : counts.live > 0
        ? "#4ADE80"
        : "#5A6472";

  const tooltip = counts.failing > 0
    ? `${counts.failing} integration${counts.failing > 1 ? "s" : ""} failing — open Settings`
    : counts.missing > 0
      ? `${counts.missing} required integration${counts.missing > 1 ? "s" : ""} missing — open Settings`
      : counts.live > 0
        ? `${counts.live} integration${counts.live > 1 ? "s" : ""} live`
        : "No integrations configured — open Settings";

  return (
    <Box
      sx={{
        position: "fixed",
        top: 16,
        right: 16,
        zIndex: 1100,
        display: "flex",
        alignItems: "center",
        gap: 0.5,
        bgcolor: "rgba(15, 22, 32, 0.78)",
        backdropFilter: "blur(8px)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: 2,
        px: 1,
        py: 0.5,
        boxShadow: "0 4px 16px rgba(0,0,0,0.3)",
      }}
    >
      <Tooltip title="Developer guide" arrow>
        <IconButton component={Link} href="/docs/developer" size="small" sx={{ color: "text.secondary" }}>
          <MenuBookIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Tooltip>
      <Tooltip title="API reference" arrow>
        <IconButton component={Link} href="/docs/api" size="small" sx={{ color: "text.secondary" }}>
          <ApiIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Tooltip>
      <Box sx={{ width: "1px", height: 18, bgcolor: "rgba(255,255,255,0.1)", mx: 0.5 }} />
      <Tooltip title={tooltip} arrow>
        <IconButton component={Link} href="/settings" size="small" sx={{ color: "text.secondary", position: "relative" }}>
          <SettingsIcon sx={{ fontSize: 18 }} />
          <Box
            sx={{
              position: "absolute",
              top: 4,
              right: 4,
              width: 7,
              height: 7,
              borderRadius: "50%",
              bgcolor: dotColor,
              boxShadow: `0 0 4px ${dotColor}`,
            }}
          />
        </IconButton>
      </Tooltip>
      <Stack direction="row" alignItems="center" spacing={0.5} sx={{ pl: 0.5, pr: 0.75 }}>
        <Typography
          variant="caption"
          sx={{ fontFamily: "monospace", fontSize: 10, color: dotColor, fontWeight: 700, letterSpacing: "0.04em" }}
        >
          {counts.live}/{INTEGRATIONS.length}
        </Typography>
      </Stack>
    </Box>
  );
}
