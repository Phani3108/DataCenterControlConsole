"use client";

import { useState } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import Button from "@mui/material/Button";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { INTEGRATIONS } from "@/lib/integrations/registry";
import { useIntegrations } from "@/lib/integrations/use-integrations";
import { clearIntegration } from "@/lib/integrations/storage";
import type { IntegrationCategory, IntegrationId, IntegrationValues, TestResult } from "@/lib/integrations/types";
import { IntegrationCard } from "./IntegrationCard";
import { ErrorConsole, logError } from "./ErrorConsole";
import { TestRunPanel } from "./TestRunPanel";

type TabKey = "all" | IntegrationCategory;

const CATEGORY_TABS: { key: TabKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "ai-platform", label: "AI" },
  { key: "backend", label: "Backend" },
  { key: "data-feed", label: "Data feeds" },
  { key: "database", label: "Database" },
  { key: "cache", label: "Cache" },
  { key: "storage", label: "Storage" },
  { key: "messaging", label: "Messaging" },
];

export function SettingsShell() {
  const { bundle, setValues, recordTest } = useIntegrations();
  const [tab, setTab] = useState<TabKey>("all");

  const integrations = INTEGRATIONS.filter((i) => tab === "all" || i.category === tab);

  const handleTest = async (id: IntegrationId, values: IntegrationValues): Promise<TestResult> => {
    try {
      const res = await fetch(`/api/integrations/${id}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ values }),
      });
      const json = (await res.json()) as TestResult;
      const result: TestResult = {
        ok: json.ok,
        message: json.message,
        latencyMs: json.latencyMs,
        detail: json.detail,
        timestamp: json.timestamp ?? new Date().toISOString(),
      };
      recordTest(id, result);
      if (!result.ok) logError(id, result.message);
      return result;
    } catch (e) {
      const result: TestResult = {
        ok: false,
        message: e instanceof Error ? e.message : String(e),
        timestamp: new Date().toISOString(),
      };
      recordTest(id, result);
      logError(id, result.message);
      return result;
    }
  };

  // Aggregate health summary
  const total = INTEGRATIONS.length;
  const live = INTEGRATIONS.filter((i) => bundle.byId[i.id]?.lastTest?.ok).length;
  const failing = INTEGRATIONS.filter((i) => bundle.byId[i.id]?.lastTest && !bundle.byId[i.id]!.lastTest!.ok).length;
  const setNotTested = INTEGRATIONS.filter((i) => {
    const st = bundle.byId[i.id];
    if (!st) return false;
    if (st.lastTest) return false;
    return i.fields.some((f) => f.required && (st.values[f.id] ?? "").trim().length > 0);
  }).length;
  const requiredMissing = INTEGRATIONS.filter((i) => {
    if (!i.required) return false;
    const st = bundle.byId[i.id];
    if (!st) return true;
    return i.fields.some((f) => f.required && !(st.values[f.id] ?? "").trim());
  }).length;

  return (
    <Box sx={{ pb: 8 }}>
      {/* Header */}
      <Box sx={{ borderBottom: "1px solid rgba(255,255,255,0.06)", py: 3 }}>
        <Container maxWidth="xl">
          <Stack direction="row" alignItems="flex-start" spacing={3}>
            <Button
              component={Link}
              href="/"
              variant="text"
              color="inherit"
              startIcon={<ArrowBackIcon />}
              sx={{ color: "text.secondary", mt: 0.5 }}
            >
              Control Tower
            </Button>
            <Box sx={{ flex: 1 }}>
              <Chip label="Settings · Integrations" color="primary" size="small" sx={{ mb: 1 }} />
              <Typography variant="h4">Connect your AI, data, and infra.</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 720 }}>
                Enter API keys, URLs, and connection details for every external integration.
                Saved locally in your browser. The backend will fall back to <code>.env</code> values
                when a field is empty here. Click <em>Test connection</em> to ping each one and
                see live success / failure.
              </Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: "wrap", gap: 0.75 }}>
                <Chip size="small" label={`${live} live`} sx={{ bgcolor: "rgba(74,222,128,0.16)", color: "#4ADE80", height: 22 }} />
                <Chip size="small" label={`${setNotTested} set · untested`} sx={{ bgcolor: "rgba(96,165,250,0.16)", color: "#60A5FA", height: 22 }} />
                <Chip size="small" label={`${failing} failing`} sx={{ bgcolor: "rgba(239,106,106,0.16)", color: "#EF6A6A", height: 22 }} />
                {requiredMissing > 0 && (
                  <Chip size="small" label={`${requiredMissing} required missing`} sx={{ bgcolor: "rgba(244,183,64,0.16)", color: "#F4B740", height: 22 }} />
                )}
                <Chip size="small" variant="outlined" label={`${total} total`} sx={{ height: 22, borderColor: "rgba(255,255,255,0.18)", color: "text.secondary" }} />
              </Stack>
            </Box>
          </Stack>
        </Container>
      </Box>

      {/* Tabs */}
      <Container maxWidth="xl" sx={{ pt: 3 }}>
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v as TabKey)}
          variant="scrollable"
          allowScrollButtonsMobile
          sx={{ mb: 3, borderBottom: "1px solid rgba(255,255,255,0.06)" }}
        >
          {CATEGORY_TABS.map((t) => (
            <Tab key={t.key} value={t.key} label={t.label} sx={{ minWidth: 90 }} />
          ))}
        </Tabs>

        {/* Two-column: integrations + side console */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 1fr) 380px" },
            gap: 3,
            alignItems: "start",
          }}
        >
          <Stack spacing={2.5}>
            {integrations.map((def) => (
              <IntegrationCard
                key={def.id}
                def={def}
                values={bundle.byId[def.id]?.values ?? {}}
                lastTest={bundle.byId[def.id]?.lastTest}
                onSave={(v) => setValues(def.id, v)}
                onTest={(v) => handleTest(def.id, v)}
                onClear={() => clearIntegration(def.id)}
              />
            ))}
            <TestRunPanel />
          </Stack>
          <Box sx={{ position: { lg: "sticky" }, top: { lg: 24 } }}>
            <ErrorConsole />
            <Box sx={{ mt: 3, p: 2, border: "1px solid rgba(255,255,255,0.08)", borderRadius: 1, bgcolor: "rgba(255,255,255,0.015)" }}>
              <Typography variant="overline" color="text.secondary">Storage policy</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5, lineHeight: 1.6 }}>
                Credentials are saved in <code>localStorage</code> on this device only. They&apos;re
                sent to the server only when you click <em>Test connection</em> or trigger an agent
                call — over HTTPS, in request headers, never in URLs or logs. The backend
                <code style={{ marginLeft: 4 }}>.env</code> values act as the fallback when a field
                is empty. To clear all locally-stored creds, click <em>Clear</em> on each card.
              </Typography>
            </Box>
            <Box sx={{ mt: 2, p: 2, border: "1px solid rgba(255,255,255,0.08)", borderRadius: 1, bgcolor: "rgba(255,255,255,0.015)" }}>
              <Typography variant="overline" color="text.secondary">Docs</Typography>
              <Stack spacing={0.5} sx={{ mt: 0.5 }}>
                <Link href="/docs/developer" passHref legacyBehavior>
                  <Typography component="a" variant="body2" sx={{ color: "primary.light", textDecoration: "none", "&:hover": { textDecoration: "underline" } }}>
                    Developer guide →
                  </Typography>
                </Link>
                <Link href="/docs/api" passHref legacyBehavior>
                  <Typography component="a" variant="body2" sx={{ color: "primary.light", textDecoration: "none", "&:hover": { textDecoration: "underline" } }}>
                    API reference →
                  </Typography>
                </Link>
              </Stack>
            </Box>
          </Box>
        </Box>
      </Container>
    </Box>
  );
}
