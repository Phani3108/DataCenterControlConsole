/**
 * Browser-side credential store.
 *
 * Wraps localStorage with a typed schema. Secret values are stored as
 * plain strings — localStorage is per-origin and per-device but is NOT
 * encrypted. Treat this as a developer-tool convenience, not a vault.
 *
 * For production deployments, the recommended path is .env on the
 * backend (FastAPI side); the FE store is a fallback for when you want
 * to rotate a key without re-deploying.
 */
import {
  INTEGRATIONS_STORAGE_KEY,
  type IntegrationId,
  type IntegrationState,
  type IntegrationsBundle,
  type IntegrationValues,
  type TestResult,
} from "./types";

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function emptyBundle(): IntegrationsBundle {
  return { version: 1, byId: {}, updatedAt: new Date().toISOString() };
}

export function readBundle(): IntegrationsBundle {
  if (!isBrowser()) return emptyBundle();
  try {
    const raw = window.localStorage.getItem(INTEGRATIONS_STORAGE_KEY);
    if (!raw) return emptyBundle();
    const parsed = JSON.parse(raw) as IntegrationsBundle;
    if (parsed && parsed.version === 1 && parsed.byId) return parsed;
    return emptyBundle();
  } catch {
    return emptyBundle();
  }
}

function writeBundle(bundle: IntegrationsBundle): void {
  if (!isBrowser()) return;
  bundle.updatedAt = new Date().toISOString();
  window.localStorage.setItem(INTEGRATIONS_STORAGE_KEY, JSON.stringify(bundle));
  // Notify other components in the same window.
  window.dispatchEvent(new CustomEvent("dct:integrations-changed"));
}

export function getIntegrationValues(id: IntegrationId): IntegrationValues {
  const bundle = readBundle();
  return bundle.byId[id]?.values ?? {};
}

export function getIntegrationState(id: IntegrationId): IntegrationState | undefined {
  return readBundle().byId[id];
}

export function setIntegrationValues(id: IntegrationId, values: IntegrationValues): void {
  const bundle = readBundle();
  const prev = bundle.byId[id];
  bundle.byId[id] = { ...prev, values };
  writeBundle(bundle);
}

export function recordTestResult(id: IntegrationId, result: TestResult): void {
  const bundle = readBundle();
  const prev = bundle.byId[id] ?? { values: {} };
  bundle.byId[id] = { ...prev, lastTest: result };
  writeBundle(bundle);
}

export function clearIntegration(id: IntegrationId): void {
  const bundle = readBundle();
  delete bundle.byId[id];
  writeBundle(bundle);
}

export function clearAll(): void {
  writeBundle(emptyBundle());
}
