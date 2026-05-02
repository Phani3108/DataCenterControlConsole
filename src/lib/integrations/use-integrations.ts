"use client";

import { useEffect, useState, useCallback } from "react";
import {
  emptyBundle,
  getIntegrationValues,
  readBundle,
  recordTestResult as storageRecord,
  setIntegrationValues as storageSet,
} from "./storage";
import type {
  IntegrationId,
  IntegrationValues,
  IntegrationsBundle,
  TestResult,
} from "./types";
import { INTEGRATION_HEADERS } from "./types";

/**
 * Subscribe to the integrations bundle. Re-renders on save / test result
 * via a custom event ("dct:integrations-changed") emitted by storage.ts.
 */
export function useIntegrations(): {
  bundle: IntegrationsBundle;
  values: (id: IntegrationId) => IntegrationValues;
  setValues: (id: IntegrationId, v: IntegrationValues) => void;
  recordTest: (id: IntegrationId, r: TestResult) => void;
  /** Build a Headers object for sending FE-stored creds with an agent call. */
  authHeaders: () => Record<string, string>;
} {
  const [bundle, setBundle] = useState<IntegrationsBundle>(emptyBundle);

  useEffect(() => {
    setBundle(readBundle());
    const handler = () => setBundle(readBundle());
    window.addEventListener("dct:integrations-changed", handler);
    window.addEventListener("storage", handler); // cross-tab sync
    return () => {
      window.removeEventListener("dct:integrations-changed", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);

  const values = useCallback((id: IntegrationId) => getIntegrationValues(id), []);

  const setValues = useCallback((id: IntegrationId, v: IntegrationValues) => {
    storageSet(id, v);
  }, []);

  const recordTest = useCallback((id: IntegrationId, r: TestResult) => {
    storageRecord(id, r);
  }, []);

  const authHeaders = useCallback(() => {
    const out: Record<string, string> = {};
    const anth = bundle.byId.anthropic?.values ?? {};
    if (anth.apiKey) out[INTEGRATION_HEADERS.anthropicKey] = anth.apiKey;
    if (anth.opusModel) out[INTEGRATION_HEADERS.anthropicOpus] = anth.opusModel;
    if (anth.sonnetModel) out[INTEGRATION_HEADERS.anthropicSonnet] = anth.sonnetModel;

    const fa = bundle.byId.fastapi?.values ?? {};
    if (fa.url) out[INTEGRATION_HEADERS.fastapiUrl] = fa.url;
    if (fa.mockAgents === "true") out[INTEGRATION_HEADERS.mockAgents] = "true";

    const ember = bundle.byId.ember?.values ?? {};
    if (ember.apiKey) out[INTEGRATION_HEADERS.emberKey] = ember.apiKey;

    const eia = bundle.byId.eia?.values ?? {};
    if (eia.apiKey) out[INTEGRATION_HEADERS.eiaKey] = eia.apiKey;

    return out;
  }, [bundle]);

  return { bundle, values, setValues, recordTest, authHeaders };
}

/**
 * Non-React getter — used by the agent SSE client which is plain async-iterable
 * code, not a hook.
 */
export function readAuthHeaders(): Record<string, string> {
  const b = readBundle();
  const out: Record<string, string> = {};
  const anth = b.byId.anthropic?.values ?? {};
  if (anth.apiKey) out[INTEGRATION_HEADERS.anthropicKey] = anth.apiKey;
  if (anth.opusModel) out[INTEGRATION_HEADERS.anthropicOpus] = anth.opusModel;
  if (anth.sonnetModel) out[INTEGRATION_HEADERS.anthropicSonnet] = anth.sonnetModel;
  const fa = b.byId.fastapi?.values ?? {};
  if (fa.url) out[INTEGRATION_HEADERS.fastapiUrl] = fa.url;
  if (fa.mockAgents === "true") out[INTEGRATION_HEADERS.mockAgents] = "true";
  const ember = b.byId.ember?.values ?? {};
  if (ember.apiKey) out[INTEGRATION_HEADERS.emberKey] = ember.apiKey;
  const eia = b.byId.eia?.values ?? {};
  if (eia.apiKey) out[INTEGRATION_HEADERS.eiaKey] = eia.apiKey;
  return out;
}
